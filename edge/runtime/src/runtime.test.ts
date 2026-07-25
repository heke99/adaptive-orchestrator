import { describe, expect, it } from "vitest";
import type { CommandRequest } from "@adaptive/contracts";
import { createMockAdapter } from "@adaptive/integration-adapters";
import type { SafetyContext } from "@adaptive/policy-model";
import { EdgeRuntime } from "./index.js";

const command: CommandRequest = {
  tenant_id: "00000000-0000-4000-8000-000000000001",
  site_id: "00000000-0000-4000-8000-000000000101",
  asset_id: "00000000-0000-4000-8000-000000000201",
  plan_id: "00000000-0000-4000-8000-000000000501",
  plan_version: 1,
  command_type: "set_charging_power",
  payload: { power_kw: 10 },
  valid_from: "2026-07-25T11:59:00.000Z",
  valid_until: "2026-07-25T12:05:00.000Z",
  idempotency_key: "edge-command-1",
};

function context(): SafetyContext {
  return {
    now: new Date("2026-07-25T12:00:00.000Z"),
    tenantId: command.tenant_id,
    siteId: command.site_id,
    currentPlanId: command.plan_id,
    currentPlanVersion: 1,
    telemetryAgeSeconds: 5,
    maxTelemetryAgeSeconds: 120,
    assetControllable: true,
    adapterHealthy: true,
    manualOverrideActive: false,
    assetTemperatureC: 27,
    maximumTemperatureC: 50,
    vehicleSoc: 0.5,
    minimumSoc: 0.15,
    siteBaseLoadKw: 200,
    siteGridLimitKw: 450,
    assetMaximumPowerKw: 22,
    authorizedCommandTypes: ["set_charging_power"],
    recentlyUsedIdempotencyKeys: new Set(),
  };
}

describe("edge runtime", () => {
  it("revalidates centrally authorized commands and dispatches shadow only", async () => {
    const adapter = createMockAdapter("vda5050", {
      tenantId: command.tenant_id,
      siteId: command.site_id,
      assetId: command.asset_id,
    });
    await adapter.connect();
    const runtime = new EdgeRuntime(new Map([[command.asset_id, adapter]]), async () => context());
    expect(
      await runtime.execute({ command, receivedAt: "2026-07-25T12:00:00.000Z" }),
    ).toMatchObject({ accepted: true, status: "shadow_accepted" });
    expect(adapter.messages[0]?.shadowMode).toBe(true);
  });

  it("rejects an unsafe command before the adapter", async () => {
    const runtime = new EdgeRuntime(new Map(), async () => ({
      ...context(),
      telemetryAgeSeconds: 999,
    }));
    expect(
      await runtime.execute({ command, receivedAt: "2026-07-25T12:00:00.000Z" }),
    ).toMatchObject({ accepted: false, detail: "telemetry_stale" });
  });
});
