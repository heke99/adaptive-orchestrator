import { afterEach, describe, expect, it } from "vitest";
import { buildApp } from "../../services/control-api/src/app.js";
import { DEMO_SITE_ID, DEMO_TENANT_ID, MemoryStore } from "../../services/control-api/src/store.js";
import {
  InMemoryEventPublisher,
  InMemoryTelemetryRepository,
  TelemetryPipeline,
} from "../../services/telemetry-ingestor/src/pipeline.js";

const token = "integration-shadow-token";
const headers = {
  authorization: `Bearer ${token}`,
  "x-tenant-id": DEMO_TENANT_ID,
};
const vehicleId = "00000000-0000-4000-8000-000000000201";

describe("shadow-mode vertical flow", () => {
  let app: Awaited<ReturnType<typeof buildApp>> | undefined;

  afterEach(async () => {
    await app?.close();
  });

  it("moves validated state through plan review into a safe shadow command and ROI", async () => {
    const telemetryRepository = new InMemoryTelemetryRepository(
      DEMO_TENANT_ID,
      DEMO_SITE_ID,
      new Set([vehicleId]),
    );
    const events = new InMemoryEventPublisher();
    const telemetry = new TelemetryPipeline(
      telemetryRepository,
      events,
      120,
      () => new Date("2026-07-25T12:00:02.000Z"),
    );
    const telemetryResult = await telemetry.ingest(
      `tenant/${DEMO_TENANT_ID}/site/${DEMO_SITE_ID}/vehicle/${vehicleId}/state`,
      JSON.stringify({
        schema_version: 1,
        tenant_id: DEMO_TENANT_ID,
        site_id: DEMO_SITE_ID,
        asset_id: vehicleId,
        asset_type: "vehicle",
        source_id: "full-demo",
        source_timestamp: "2026-07-25T12:00:00.000Z",
        received_timestamp: "2026-07-25T12:00:01.000Z",
        sequence_number: 1,
        quality: "good",
        idempotency_key: "vertical-telemetry-1",
        measurements: { soc: 0.46, temperature_c: 27 },
      }),
    );
    expect(telemetryResult.status).toBe("accepted");
    expect(events.events[0]?.envelope.event_type).toBe("telemetry.vehicle.received");

    const store = new MemoryStore();
    const vehicle = store.vehicles.get(vehicleId);
    if (!vehicle) throw new Error("demo vehicle missing");
    vehicle.lastSeenAt = new Date().toISOString();
    app = await buildApp({
      store,
      demoToken: token,
      optimizer: async () => ({
        status: "generated",
        optimizerVersion: "integration-0.1",
        solverVersion: "OR-Tools CP-SAT",
        objectiveValue: 7,
        actions: [
          {
            sequence: 1,
            actionType: "charge",
            assetId: vehicleId,
            taskId: null,
            chargerId: "00000000-0000-4000-8000-000000000301",
            startsAt: new Date().toISOString(),
            endsAt: new Date(Date.now() + 30 * 60_000).toISOString(),
            powerKw: 10,
            reasonCode: "critical_reserve",
            explanation: "Charge before the next critical work window.",
            confidence: 0.93,
          },
        ],
        violatedRequirements: [],
        recommendedOperatorActions: [],
      }),
    });

    const optimization = await app.inject({
      method: "POST",
      url: `/api/v1/sites/${DEMO_SITE_ID}/optimization-runs`,
      headers,
      payload: { horizonMinutes: 480 },
    });
    const plan = optimization.json<{ plan: { id: string; version: number } }>().plan;
    expect(optimization.statusCode).toBe(201);

    expect(
      (
        await app.inject({
          method: "POST",
          url: `/api/v1/plans/${plan.id}/approve`,
          headers,
          payload: { reason: "Integration operator approval." },
        })
      ).statusCode,
    ).toBe(200);
    expect(
      (
        await app.inject({
          method: "POST",
          url: `/api/v1/plans/${plan.id}/publish`,
          headers,
          payload: {},
        })
      ).json<{ status: string }>().status,
    ).toBe("published");

    const shadow = await app.inject({
      method: "POST",
      url: "/api/v1/commands",
      headers,
      payload: {
        tenant_id: DEMO_TENANT_ID,
        site_id: DEMO_SITE_ID,
        asset_id: vehicleId,
        plan_id: plan.id,
        plan_version: plan.version,
        command_type: "set_charging_power",
        payload: { power_kw: 10 },
        valid_from: new Date(Date.now() - 1000).toISOString(),
        valid_until: new Date(Date.now() + 30_000).toISOString(),
        idempotency_key: "vertical-command-1",
      },
    });
    expect(shadow.statusCode).toBe(202);
    expect(shadow.json<{ status: string; shadowMode: boolean }>()).toMatchObject({
      status: "shadow_dispatched",
      shadowMode: true,
    });

    const roi = await app.inject({
      method: "GET",
      url: `/api/v1/sites/${DEMO_SITE_ID}/roi`,
      headers,
    });
    expect(roi.statusCode).toBe(200);
    expect(roi.json<{ totalSavingMinor: number }>().totalSavingMinor).toBeGreaterThan(0);
    expect(store.audit.map((entry) => entry.action)).toEqual(
      expect.arrayContaining(["plan.created", "plan.approve", "plan.publish"]),
    );
  });
});
