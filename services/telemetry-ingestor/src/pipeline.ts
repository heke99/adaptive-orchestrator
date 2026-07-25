import { randomUUID } from "node:crypto";
import {
  EventEnvelopeSchema,
  TelemetrySchema,
  type CanonicalEventEnvelope,
  type CanonicalTelemetry,
} from "@adaptive/contracts";

export interface TelemetryRepository {
  tenantOwnsSite(tenantId: string, siteId: string): Promise<boolean>;
  assetBelongsToSite(assetId: string, tenantId: string, siteId: string): Promise<boolean>;
  hasIdempotencyKey(key: string): Promise<boolean>;
  persistTelemetry(item: CanonicalTelemetry, stale: boolean): Promise<void>;
  updateCurrentState(item: CanonicalTelemetry, stale: boolean): Promise<void>;
  recordIncident(input: {
    tenantId: string;
    siteId: string;
    assetId: string;
    code: string;
    detail: string;
  }): Promise<void>;
}

export interface EventPublisher {
  publish(subject: string, envelope: CanonicalEventEnvelope): Promise<void>;
}

export interface IngestResult {
  status: "accepted" | "duplicate" | "rejected";
  reason: string | null;
  stale: boolean;
}

const topicPattern =
  /^tenant\/([^/]+)\/site\/([^/]+)\/(vehicle|charger|meter)\/([^/]+)\/(state|battery|telemetry)$/;

export class TelemetryPipeline {
  private readonly lastSequence = new Map<string, number>();

  constructor(
    private readonly repository: TelemetryRepository,
    private readonly publisher: EventPublisher,
    private readonly staleAfterSeconds = 120,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  async ingest(topic: string, rawPayload: Uint8Array | string): Promise<IngestResult> {
    const match = topicPattern.exec(topic);
    if (!match) return { status: "rejected", reason: "invalid_topic", stale: false };
    const [, topicTenant, topicSite, , topicAsset] = match;

    let json: unknown;
    try {
      json = JSON.parse(
        typeof rawPayload === "string" ? rawPayload : new TextDecoder().decode(rawPayload),
      );
    } catch {
      return { status: "rejected", reason: "invalid_json", stale: false };
    }
    const parsed = TelemetrySchema.safeParse(json);
    if (!parsed.success)
      return { status: "rejected", reason: "schema_validation_failed", stale: false };
    const item = parsed.data;

    if (
      topicTenant !== item.tenant_id ||
      topicSite !== item.site_id ||
      topicAsset !== item.asset_id
    )
      return { status: "rejected", reason: "topic_payload_mismatch", stale: false };
    if (!(await this.repository.tenantOwnsSite(item.tenant_id, item.site_id)))
      return { status: "rejected", reason: "tenant_site_mismatch", stale: false };
    if (!(await this.repository.assetBelongsToSite(item.asset_id, item.tenant_id, item.site_id)))
      return { status: "rejected", reason: "asset_site_mismatch", stale: false };
    if (await this.repository.hasIdempotencyKey(item.idempotency_key))
      return { status: "duplicate", reason: "idempotency_key_seen", stale: false };

    const sequenceKey = `${item.source_id}:${item.asset_id}`;
    const previous = this.lastSequence.get(sequenceKey);
    if (previous !== undefined && item.sequence_number <= previous)
      return { status: "rejected", reason: "sequence_not_increasing", stale: false };

    const ageSeconds = Math.max(
      0,
      (this.clock().getTime() - Date.parse(item.source_timestamp)) / 1000,
    );
    const stale = ageSeconds > this.staleAfterSeconds || item.quality === "stale";
    await this.repository.persistTelemetry(item, stale);
    await this.repository.updateCurrentState(item, stale);
    this.lastSequence.set(sequenceKey, item.sequence_number);

    const eventType =
      item.asset_type === "vehicle"
        ? "telemetry.vehicle.received"
        : item.asset_type === "battery"
          ? "telemetry.battery.received"
          : item.asset_type === "charger"
            ? "telemetry.charger.received"
            : "telemetry.energy.received";
    const receivedAt = this.clock().toISOString();
    const envelope = EventEnvelopeSchema.parse({
      event_id: randomUUID(),
      event_type: eventType,
      schema_version: 1,
      tenant_id: item.tenant_id,
      site_id: item.site_id,
      source: "telemetry-ingestor",
      source_event_id: item.idempotency_key,
      correlation_id: randomUUID(),
      causation_id: null,
      occurred_at: item.source_timestamp,
      received_at: receivedAt,
      payload: { asset_id: item.asset_id, quality: item.quality, stale },
    });
    await this.publisher.publish(`events.${eventType}`, envelope);

    if (stale) {
      await this.repository.recordIncident({
        tenantId: item.tenant_id,
        siteId: item.site_id,
        assetId: item.asset_id,
        code: "stale_telemetry",
        detail: `Telemetry was ${Math.round(ageSeconds)} seconds old at ingestion.`,
      });
    }
    return { status: "accepted", reason: null, stale };
  }
}

export class InMemoryTelemetryRepository implements TelemetryRepository {
  readonly items: CanonicalTelemetry[] = [];
  readonly incidents: Array<{ code: string; assetId: string }> = [];
  readonly current = new Map<string, { item: CanonicalTelemetry; stale: boolean }>();
  readonly idempotency = new Set<string>();

  constructor(
    private readonly tenantId: string,
    private readonly siteId: string,
    private readonly assetIds: ReadonlySet<string>,
  ) {}

  async tenantOwnsSite(tenantId: string, siteId: string): Promise<boolean> {
    return tenantId === this.tenantId && siteId === this.siteId;
  }

  async assetBelongsToSite(assetId: string, tenantId: string, siteId: string): Promise<boolean> {
    return tenantId === this.tenantId && siteId === this.siteId && this.assetIds.has(assetId);
  }

  async hasIdempotencyKey(key: string): Promise<boolean> {
    return this.idempotency.has(key);
  }

  async persistTelemetry(item: CanonicalTelemetry): Promise<void> {
    this.items.push(item);
    this.idempotency.add(item.idempotency_key);
  }

  async updateCurrentState(item: CanonicalTelemetry, stale: boolean): Promise<void> {
    this.current.set(item.asset_id, { item, stale });
  }

  async recordIncident(input: { assetId: string; code: string }): Promise<void> {
    this.incidents.push({ assetId: input.assetId, code: input.code });
  }
}

export class InMemoryEventPublisher implements EventPublisher {
  readonly events: Array<{ subject: string; envelope: CanonicalEventEnvelope }> = [];

  async publish(subject: string, envelope: CanonicalEventEnvelope): Promise<void> {
    this.events.push({ subject, envelope });
  }
}
