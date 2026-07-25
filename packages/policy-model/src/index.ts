import type { CommandRequest } from "@adaptive/contracts";

export interface SafetyContext {
  now: Date;
  tenantId: string;
  siteId: string;
  currentPlanId: string;
  currentPlanVersion: number;
  telemetryAgeSeconds: number;
  maxTelemetryAgeSeconds: number;
  assetControllable: boolean;
  adapterHealthy: boolean;
  manualOverrideActive: boolean;
  assetTemperatureC: number | null;
  maximumTemperatureC: number;
  vehicleSoc: number | null;
  minimumSoc: number;
  siteBaseLoadKw: number;
  siteGridLimitKw: number;
  assetMaximumPowerKw: number;
  authorizedCommandTypes: readonly CommandRequest["command_type"][];
  recentlyUsedIdempotencyKeys: ReadonlySet<string>;
}

export interface SafetyDecision {
  allowed: boolean;
  mode: "shadow" | "blocked";
  reasons: string[];
  checkedAt: string;
}

export function evaluateCommand(command: CommandRequest, context: SafetyContext): SafetyDecision {
  const reasons: string[] = [];
  const requestedPower =
    command.command_type === "set_charging_power" && typeof command.payload.power_kw === "number"
      ? command.payload.power_kw
      : 0;

  if (command.tenant_id !== context.tenantId) reasons.push("tenant_mismatch");
  if (command.site_id !== context.siteId) reasons.push("site_mismatch");
  if (command.plan_id !== context.currentPlanId) reasons.push("plan_superseded");
  if (command.plan_version !== context.currentPlanVersion) reasons.push("plan_version_stale");
  if (context.now < new Date(command.valid_from)) reasons.push("not_yet_valid");
  if (context.now >= new Date(command.valid_until)) reasons.push("command_expired");
  if (context.telemetryAgeSeconds > context.maxTelemetryAgeSeconds) reasons.push("telemetry_stale");
  if (!context.assetControllable) reasons.push("asset_not_controllable");
  if (!context.adapterHealthy) reasons.push("adapter_unhealthy");
  if (context.manualOverrideActive) reasons.push("manual_override_active");
  if (!context.authorizedCommandTypes.includes(command.command_type))
    reasons.push("command_type_not_authorized");
  if (context.recentlyUsedIdempotencyKeys.has(command.idempotency_key))
    reasons.push("duplicate_command");
  if (context.assetTemperatureC !== null && context.assetTemperatureC > context.maximumTemperatureC)
    reasons.push("temperature_limit");
  if (
    context.vehicleSoc !== null &&
    context.vehicleSoc <= context.minimumSoc &&
    command.command_type === "dispatch_task"
  )
    reasons.push("minimum_soc");
  if (requestedPower < 0 || requestedPower > context.assetMaximumPowerKw)
    reasons.push("asset_power_limit");
  if (context.siteBaseLoadKw + requestedPower > context.siteGridLimitKw)
    reasons.push("site_grid_limit");

  return {
    allowed: reasons.length === 0,
    mode: reasons.length === 0 ? "shadow" : "blocked",
    reasons,
    checkedAt: context.now.toISOString(),
  };
}

const allowedTransitions = new Map<string, ReadonlySet<string>>([
  ["draft", new Set(["validated", "rejected", "cancelled"])],
  ["validated", new Set(["authorized", "rejected", "expired", "cancelled"])],
  ["authorized", new Set(["queued", "shadow_dispatched", "expired", "cancelled"])],
  ["queued", new Set(["dispatched", "shadow_dispatched", "cancelled", "failed"])],
  ["dispatched", new Set(["acknowledged", "failed", "expired"])],
  ["acknowledged", new Set(["executing", "succeeded", "failed"])],
  ["executing", new Set(["succeeded", "failed", "rolled_back"])],
]);

export function canTransitionCommand(from: string, to: string): boolean {
  return allowedTransitions.get(from)?.has(to) ?? false;
}
