import { describe, expect, it } from "vitest";
import { EventEnvelopeSchema, TelemetrySchema, mqttTopic } from "./index.js";

const id = "00000000-0000-4000-8000-000000000001";

describe("canonical contracts", () => {
  it("accepts canonical telemetry and keeps SoC as decimal", () => {
    const parsed = TelemetrySchema.parse({
      schema_version: 1,
      tenant_id: id,
      site_id: "00000000-0000-4000-8000-000000000101",
      asset_id: "00000000-0000-4000-8000-000000000201",
      asset_type: "vehicle",
      source_id: "simulator",
      source_timestamp: "2026-07-25T12:00:00.000Z",
      received_timestamp: "2026-07-25T12:00:00.100Z",
      sequence_number: 1,
      quality: "good",
      idempotency_key: "sim-vehicle-1",
      measurements: { soc: 0.72, temperature_c: 28 },
    });
    expect(parsed.measurements.soc).toBe(0.72);
  });

  it("rejects percentages accidentally sent as SoC", () => {
    expect(() =>
      TelemetrySchema.parse({
        schema_version: 1,
        tenant_id: id,
        site_id: id,
        asset_id: id,
        asset_type: "vehicle",
        source_id: "bad",
        source_timestamp: "2026-07-25T12:00:00.000Z",
        received_timestamp: "2026-07-25T12:00:00.000Z",
        sequence_number: 1,
        quality: "good",
        idempotency_key: "bad-message",
        measurements: { soc: 72 },
      }),
    ).toThrow();
  });

  it("requires a known canonical event type", () => {
    expect(() =>
      EventEnvelopeSchema.parse({
        event_id: id,
        event_type: "unknown.event",
        schema_version: 1,
        tenant_id: id,
        site_id: id,
        source: "test",
        source_event_id: "one",
        correlation_id: id,
        occurred_at: "2026-07-25T12:00:00.000Z",
        received_at: "2026-07-25T12:00:00.000Z",
        payload: {},
      }),
    ).toThrow();
  });

  it("builds a tenant and site scoped MQTT topic", () => {
    expect(
      mqttTopic({
        tenantId: "tenant-a",
        siteId: "site-a",
        assetType: "vehicle",
        assetId: "vehicle-a",
        channel: "state",
      }),
    ).toBe("tenant/tenant-a/site/site-a/vehicle/vehicle-a/state");
  });
});
