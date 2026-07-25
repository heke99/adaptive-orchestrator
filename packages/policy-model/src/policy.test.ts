import { describe, expect, it } from "vitest";
import type { CommandRequest } from "@adaptive/contracts";
import { canTransitionCommand, evaluateCommand, type SafetyContext } from "./index.js";

const command: CommandRequest = {
  tenant_id: "00000000-0000-4000-8000-000000000001",
  site_id: "00000000-0000-4000-8000-000000000101",
  asset_id: "00000000-0000-4000-8000-000000000201",
  plan_id: "00000000-0000-4000-8000-000000000501",
  plan_version: 3,
  command_type: "set_charging_power",
  payload: { power_kw: 12 },
  valid_from: "2026-07-25T11:59:00.000Z",
  valid_until: "2026-07-25T12:01:00.000Z",
  idempotency_key: "command-0001",
};

const safe: SafetyContext = {
  now: new Date("2026-07-25T12:00:00.000Z"),
  tenantId: command.tenant_id,
  siteId: command.site_id,
  currentPlanId: command.plan_id,
  currentPlanVersion: 3,
  telemetryAgeSeconds: 4,
  maxTelemetryAgeSeconds: 120,
  assetControllable: true,
  adapterHealthy: true,
  manualOverrideActive: false,
  assetTemperatureC: 29,
  maximumTemperatureC: 50,
  vehicleSoc: 0.55,
  minimumSoc: 0.15,
  siteBaseLoadKw: 200,
  siteGridLimitKw: 250,
  assetMaximumPowerKw: 20,
  authorizedCommandTypes: ["set_charging_power"],
  recentlyUsedIdempotencyKeys: new Set(),
};

describe("Safety Gate", () => {
  it("permits safe commands only as shadow dispatch", () => {
    expect(evaluateCommand(command, safe)).toMatchObject({ allowed: true, mode: "shadow" });
  });

  it("rejects stale telemetry and excessive site power", () => {
    const result = evaluateCommand(
      { ...command, payload: { power_kw: 30 } },
      { ...safe, telemetryAgeSeconds: 121, siteBaseLoadKw: 240 },
    );
    expect(result.allowed).toBe(false);
    expect(result.reasons).toEqual(
      expect.arrayContaining(["telemetry_stale", "asset_power_limit", "site_grid_limit"]),
    );
  });

  it("does not permit state-machine shortcuts", () => {
    expect(canTransitionCommand("draft", "succeeded")).toBe(false);
    expect(canTransitionCommand("authorized", "shadow_dispatched")).toBe(true);
  });
});
