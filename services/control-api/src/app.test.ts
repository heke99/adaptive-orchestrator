import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "./app.js";
import { DEMO_SITE_ID, DEMO_TENANT_ID, MemoryStore } from "./store.js";

const token = "test-shadow-token";
const headers = {
  authorization: `Bearer ${token}`,
  "x-tenant-id": DEMO_TENANT_ID,
};

describe("control API", () => {
  let app: FastifyInstance;
  let store: MemoryStore;

  beforeEach(async () => {
    store = new MemoryStore();
    app = await buildApp({
      store,
      demoToken: token,
      optimizer: async () => ({
        status: "generated",
        optimizerVersion: "test",
        solverVersion: "cp-sat-test",
        objectiveValue: 42,
        actions: [
          {
            sequence: 1,
            actionType: "charge",
            assetId: "00000000-0000-4000-8000-000000000204",
            taskId: null,
            chargerId: "00000000-0000-4000-8000-000000000301",
            startsAt: "2026-07-25T12:00:00.000Z",
            endsAt: "2026-07-25T12:30:00.000Z",
            powerKw: 12,
            reasonCode: "low_soc",
            explanation: "Charge before the next critical task.",
            confidence: 0.91,
          },
        ],
        violatedRequirements: [],
        recommendedOperatorActions: [],
      }),
    });
  });

  afterEach(async () => {
    await app.close();
  });

  it("requires authentication and a valid tenant context", async () => {
    expect((await app.inject({ method: "GET", url: "/api/v1/sites" })).statusCode).toBe(401);
    expect(
      (
        await app.inject({
          method: "GET",
          url: "/api/v1/sites",
          headers: { authorization: `Bearer ${token}` },
        })
      ).statusCode,
    ).toBe(400);
  });

  it("isolates resources by tenant", async () => {
    const response = await app.inject({
      method: "GET",
      url: `/api/v1/sites/${DEMO_SITE_ID}`,
      headers: {
        authorization: `Bearer ${token}`,
        "x-tenant-id": "00000000-0000-4000-8000-000000000002",
      },
    });
    expect(response.statusCode).toBe(404);
  });

  it("creates a versioned optimizer plan and supports advisory approval", async () => {
    const created = await app.inject({
      method: "POST",
      url: `/api/v1/sites/${DEMO_SITE_ID}/optimization-runs`,
      headers,
      payload: { horizonMinutes: 480 },
    });
    expect(created.statusCode).toBe(201);
    const payload = created.json<{ plan: { id: string; status: string; version: number } }>();
    expect(payload.plan).toMatchObject({ status: "review_required", version: 1 });

    const approved = await app.inject({
      method: "POST",
      url: `/api/v1/plans/${payload.plan.id}/approve`,
      headers,
      payload: { reason: "Shift leader reviewed the constraints." },
    });
    expect(approved.json<{ status: string }>().status).toBe("approved");

    const published = await app.inject({
      method: "POST",
      url: `/api/v1/plans/${payload.plan.id}/publish`,
      headers,
      payload: {},
    });
    expect(published.json<{ status: string }>().status).toBe("published");
  });

  it("deduplicates telemetry batches", async () => {
    const item = {
      schema_version: 1,
      tenant_id: DEMO_TENANT_ID,
      site_id: DEMO_SITE_ID,
      asset_id: "00000000-0000-4000-8000-000000000201",
      asset_type: "vehicle",
      source_id: "simulator",
      source_timestamp: "2026-07-25T12:00:00.000Z",
      received_timestamp: "2026-07-25T12:00:00.100Z",
      sequence_number: 1,
      quality: "good",
      idempotency_key: "telemetry-0001",
      measurements: { soc: 0.52 },
    };
    const first = await app.inject({
      method: "POST",
      url: "/api/v1/edge/telemetry/batch",
      headers,
      payload: { items: [item] },
    });
    const second = await app.inject({
      method: "POST",
      url: "/api/v1/edge/telemetry/batch",
      headers,
      payload: { items: [item] },
    });
    expect(first.json<{ accepted: number }>().accepted).toBe(1);
    expect(second.json<{ duplicates: number }>().duplicates).toBe(1);
  });

  it("rejects an unsafe shadow command and records reasons", async () => {
    const plan = store.createPlan({
      tenantId: DEMO_TENANT_ID,
      siteId: DEMO_SITE_ID,
      runId: "missing-run",
      status: "generated",
      optimizerVersion: "test",
      solverVersion: "test",
      objectiveValue: 0,
      actions: [],
      inputSnapshot: {},
    });
    const result = await app.inject({
      method: "POST",
      url: "/api/v1/commands",
      headers,
      payload: {
        tenant_id: DEMO_TENANT_ID,
        site_id: DEMO_SITE_ID,
        asset_id: "00000000-0000-4000-8000-000000000201",
        plan_id: plan.id,
        plan_version: plan.version,
        command_type: "set_charging_power",
        payload: { power_kw: 200 },
        valid_from: new Date(Date.now() - 1000).toISOString(),
        valid_until: new Date(Date.now() + 60_000).toISOString(),
        idempotency_key: "command-test-1",
      },
    });
    expect(result.statusCode).toBe(409);
    expect(result.json<{ status: string; rejectionReasons: string[] }>()).toMatchObject({
      status: "rejected",
      rejectionReasons: expect.arrayContaining(["asset_power_limit"]),
    });
  });
});
