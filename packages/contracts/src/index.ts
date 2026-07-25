import { z } from "zod";

export const UUID = z.string().uuid();
export const isoDateTime = z.string().datetime({ offset: true });

export const canonicalEventTypes = [
  "asset.registered",
  "asset.capability.changed",
  "telemetry.vehicle.received",
  "telemetry.battery.received",
  "telemetry.charger.received",
  "telemetry.energy.received",
  "task.created",
  "task.updated",
  "task.cancelled",
  "task.at_risk",
  "forecast.generated",
  "forecast.invalidated",
  "optimization.requested",
  "optimization.completed",
  "optimization.infeasible",
  "plan.created",
  "plan.published",
  "plan.superseded",
  "plan.expired",
  "command.requested",
  "command.validated",
  "command.authorized",
  "command.rejected",
  "command.dispatched",
  "command.acknowledged",
  "command.executed",
  "command.failed",
  "override.activated",
  "override.released",
  "adapter.connected",
  "adapter.disconnected",
  "adapter.error",
  "incident.created",
  "savings.calculated",
] as const;

export const EventEnvelopeSchema = z
  .object({
    event_id: UUID,
    event_type: z.enum(canonicalEventTypes),
    schema_version: z.literal(1),
    tenant_id: UUID,
    site_id: UUID,
    source: z.string().min(1),
    source_event_id: z.string().min(1),
    correlation_id: UUID,
    causation_id: UUID.nullable().optional(),
    occurred_at: isoDateTime,
    received_at: isoDateTime,
    payload: z.record(z.string(), z.unknown()),
  })
  .strict();

export const TelemetrySchema = z
  .object({
    schema_version: z.literal(1),
    tenant_id: UUID,
    site_id: UUID,
    asset_id: UUID,
    asset_type: z.enum(["vehicle", "battery", "charger", "meter"]),
    source_id: z.string().min(1),
    source_timestamp: isoDateTime,
    received_timestamp: isoDateTime,
    sequence_number: z.number().int().nonnegative(),
    quality: z.enum(["good", "uncertain", "bad", "stale"]),
    idempotency_key: z.string().min(8),
    measurements: z
      .object({
        soc: z.number().min(0).max(1).optional(),
        soh: z.number().min(0).max(1).optional(),
        temperature_c: z.number().min(-50).max(150).optional(),
        power_kw: z.number().optional(),
        energy_kwh: z.number().nonnegative().optional(),
        status: z.string().optional(),
        position_x_m: z.number().optional(),
        position_y_m: z.number().optional(),
      })
      .catchall(z.union([z.string(), z.number(), z.boolean(), z.null()])),
  })
  .strict();

export const TelemetryBatchSchema = z.object({
  items: z.array(TelemetrySchema).min(1).max(1000),
});

export const CommandRequestSchema = z
  .object({
    tenant_id: UUID,
    site_id: UUID,
    asset_id: UUID,
    plan_id: UUID,
    plan_version: z.number().int().positive(),
    command_type: z.enum([
      "set_charging_power",
      "start_charging",
      "stop_charging",
      "dispatch_task",
    ]),
    payload: z.record(z.string(), z.unknown()),
    valid_from: isoDateTime,
    valid_until: isoDateTime,
    idempotency_key: z.string().min(8),
  })
  .strict();

export type CanonicalEventEnvelope = z.infer<typeof EventEnvelopeSchema>;
export type CanonicalTelemetry = z.infer<typeof TelemetrySchema>;
export type CommandRequest = z.infer<typeof CommandRequestSchema>;

export function mqttTopic(input: {
  tenantId: string;
  siteId: string;
  assetType: "vehicle" | "charger" | "meter" | "task";
  assetId: string;
  channel: "state" | "battery" | "telemetry";
}): string {
  return `tenant/${input.tenantId}/site/${input.siteId}/${input.assetType}/${input.assetId}/${input.channel}`;
}
