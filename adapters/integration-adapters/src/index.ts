import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { CanonicalTelemetry } from "@adaptive/contracts";

export const adapterKinds = [
  "rmf",
  "vda5050",
  "openems",
  "modbus",
  "opcua",
  "ocpp",
  "toyota-tone",
  "toyota-isite",
  "wms-rest",
  "mes-rest",
] as const;
export type AdapterKind = (typeof adapterKinds)[number];

export const AdapterConfigSchema = z
  .object({
    id: z.string().uuid(),
    tenantId: z.string().uuid(),
    siteId: z.string().uuid(),
    kind: z.enum(adapterKinds),
    endpoint: z.string().min(1),
    enabled: z.boolean(),
    staleAfterSeconds: z.number().int().positive().default(120),
    credentialsRef: z.string().min(1).nullable(),
    mappingVersion: z.string().min(1),
    settings: z.record(z.string(), z.unknown()),
  })
  .strict();
export type AdapterConfig = z.infer<typeof AdapterConfigSchema>;

export interface AdapterHealth {
  status: "healthy" | "degraded" | "offline";
  checkedAt: string;
  detail: string;
}

export interface ExternalMessage {
  externalId: string;
  occurredAt: string;
  payload: Readonly<Record<string, unknown>>;
}

export interface AdapterCommand {
  commandId: string;
  assetExternalId: string;
  commandType: string;
  payload: Readonly<Record<string, unknown>>;
  expiresAt: string;
  shadowMode: boolean;
}

export interface AdapterCommandResult {
  commandId: string;
  accepted: boolean;
  status: "shadow_accepted" | "rejected" | "acknowledged";
  externalReference: string | null;
  detail: string;
}

export interface IndustrialAdapter {
  readonly kind: AdapterKind;
  connect(): Promise<AdapterHealth>;
  health(): Promise<AdapterHealth>;
  mapTelemetry(message: ExternalMessage): Promise<CanonicalTelemetry[]>;
  dispatch(command: AdapterCommand): Promise<AdapterCommandResult>;
  disconnect(): Promise<void>;
}

export class MockIndustrialAdapter implements IndustrialAdapter {
  private connected = false;
  readonly messages: AdapterCommand[] = [];

  constructor(
    readonly kind: AdapterKind,
    private readonly config: AdapterConfig,
    private readonly assetId: string,
  ) {
    AdapterConfigSchema.parse(config);
  }

  async connect(): Promise<AdapterHealth> {
    this.connected = true;
    return this.health();
  }

  async health(): Promise<AdapterHealth> {
    return {
      status: this.connected ? "healthy" : "offline",
      checkedAt: new Date().toISOString(),
      detail: this.connected ? `${this.kind} mock contract active` : "not connected",
    };
  }

  async mapTelemetry(message: ExternalMessage): Promise<CanonicalTelemetry[]> {
    if (!this.connected) throw new Error("adapter_not_connected");
    const numeric = (key: string): number | undefined => {
      const value = message.payload[key];
      return typeof value === "number" ? value : undefined;
    };
    const soc = numeric("soc");
    const temperatureC = numeric("temperature_c");
    const powerKw = numeric("power_kw");
    return [
      {
        schema_version: 1,
        tenant_id: this.config.tenantId,
        site_id: this.config.siteId,
        asset_id: this.assetId,
        asset_type:
          this.kind === "openems" ? "meter" : this.kind === "ocpp" ? "charger" : "vehicle",
        source_id: `${this.kind}:${this.config.id}`,
        source_timestamp: message.occurredAt,
        received_timestamp: new Date().toISOString(),
        sequence_number: Number(message.payload.sequence ?? 0),
        quality: "good",
        idempotency_key: `${this.kind}:${message.externalId}`,
        measurements: {
          ...(soc === undefined ? {} : { soc }),
          ...(temperatureC === undefined ? {} : { temperature_c: temperatureC }),
          ...(powerKw === undefined ? {} : { power_kw: powerKw }),
        },
      },
    ];
  }

  async dispatch(command: AdapterCommand): Promise<AdapterCommandResult> {
    if (!this.connected)
      return {
        commandId: command.commandId,
        accepted: false,
        status: "rejected",
        externalReference: null,
        detail: "adapter_not_connected",
      };
    if (!command.shadowMode)
      return {
        commandId: command.commandId,
        accepted: false,
        status: "rejected",
        externalReference: null,
        detail: "MVP only permits shadow commands.",
      };
    this.messages.push(command);
    return {
      commandId: command.commandId,
      accepted: true,
      status: "shadow_accepted",
      externalReference: `mock-${randomUUID()}`,
      detail: "Contract accepted; no physical command was sent.",
    };
  }

  async disconnect(): Promise<void> {
    this.connected = false;
  }
}

export function createMockAdapter(
  kind: AdapterKind,
  input: {
    tenantId: string;
    siteId: string;
    assetId: string;
  },
): MockIndustrialAdapter {
  return new MockIndustrialAdapter(
    kind,
    {
      id: randomUUID(),
      tenantId: input.tenantId,
      siteId: input.siteId,
      kind,
      endpoint: `mock://${kind}`,
      enabled: true,
      staleAfterSeconds: 120,
      credentialsRef: null,
      mappingVersion: "1.0.0",
      settings: {},
    },
    input.assetId,
  );
}
