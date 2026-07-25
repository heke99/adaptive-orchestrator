import { describe, expect, it } from "vitest";
import {
  InMemoryEventPublisher,
  InMemoryTelemetryRepository,
  TelemetryPipeline,
} from "./pipeline.js";

const tenant = "00000000-0000-4000-8000-000000000001";
const site = "00000000-0000-4000-8000-000000000101";
const asset = "00000000-0000-4000-8000-000000000201";
const topic = `tenant/${tenant}/site/${site}/vehicle/${asset}/state`;

function payload(overrides: Readonly<Record<string, unknown>> = {}): string {
  return JSON.stringify({
    schema_version: 1,
    tenant_id: tenant,
    site_id: site,
    asset_id: asset,
    asset_type: "vehicle",
    source_id: "simulator",
    source_timestamp: "2026-07-25T12:00:00.000Z",
    received_timestamp: "2026-07-25T12:00:01.000Z",
    sequence_number: 1,
    quality: "good",
    idempotency_key: "telemetry-0001",
    measurements: { soc: 0.5 },
    ...overrides,
  });
}

describe("telemetry pipeline", () => {
  it("validates, persists state and publishes a canonical event", async () => {
    const repository = new InMemoryTelemetryRepository(tenant, site, new Set([asset]));
    const publisher = new InMemoryEventPublisher();
    const pipeline = new TelemetryPipeline(
      repository,
      publisher,
      120,
      () => new Date("2026-07-25T12:00:10.000Z"),
    );
    expect(await pipeline.ingest(topic, payload())).toEqual({
      status: "accepted",
      reason: null,
      stale: false,
    });
    expect(repository.items).toHaveLength(1);
    expect(publisher.events[0]?.envelope.event_type).toBe("telemetry.vehicle.received");
  });

  it("deduplicates and rejects non-increasing sequence numbers", async () => {
    const repository = new InMemoryTelemetryRepository(tenant, site, new Set([asset]));
    const publisher = new InMemoryEventPublisher();
    const pipeline = new TelemetryPipeline(repository, publisher);
    await pipeline.ingest(topic, payload());
    expect(await pipeline.ingest(topic, payload())).toMatchObject({ status: "duplicate" });
    repository.idempotency.clear();
    expect(
      await pipeline.ingest(topic, payload({ idempotency_key: "telemetry-0002" })),
    ).toMatchObject({ status: "rejected", reason: "sequence_not_increasing" });
  });

  it("marks stale data and creates an incident", async () => {
    const repository = new InMemoryTelemetryRepository(tenant, site, new Set([asset]));
    const pipeline = new TelemetryPipeline(
      repository,
      new InMemoryEventPublisher(),
      120,
      () => new Date("2026-07-25T12:03:00.000Z"),
    );
    expect(await pipeline.ingest(topic, payload())).toMatchObject({ stale: true });
    expect(repository.incidents).toEqual([{ assetId: asset, code: "stale_telemetry" }]);
  });

  it("rejects cross-tenant topic spoofing", async () => {
    const repository = new InMemoryTelemetryRepository(tenant, site, new Set([asset]));
    const pipeline = new TelemetryPipeline(repository, new InMemoryEventPublisher());
    expect(
      await pipeline.ingest(
        `tenant/00000000-0000-4000-8000-000000000002/site/${site}/vehicle/${asset}/state`,
        payload(),
      ),
    ).toMatchObject({ status: "rejected", reason: "topic_payload_mismatch" });
  });
});
