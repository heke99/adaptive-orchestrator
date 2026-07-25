export type UUID = string;
export type IsoDateTime = string;
export type CurrencyCode = "SEK" | "EUR" | "USD";

export interface TenantScoped {
  id: UUID;
  tenantId: UUID;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

export interface Site extends TenantScoped {
  name: string;
  code: string;
  timezone: string;
  status: "active" | "paused" | "decommissioned";
  gridLimitKw: number;
}

export interface Vehicle extends TenantScoped {
  siteId: UUID;
  externalId: string;
  name: string;
  vehicleType: "agv" | "amr" | "forklift" | "manual_forklift";
  status: "available" | "busy" | "charging" | "faulted" | "offline";
  controllable: boolean;
  capabilities: string[];
  soc: number;
  soh: number;
  temperatureC: number;
  maxChargingPowerKw: number;
  currentTaskId: UUID | null;
  nextTaskId: UUID | null;
  lastSeenAt: IsoDateTime;
}

export interface Charger extends TenantScoped {
  siteId: UUID;
  externalId: string;
  name: string;
  status: "available" | "charging" | "faulted" | "offline";
  connectorCount: number;
  maxPowerKw: number;
  activePowerKw: number;
  connectedVehicleId: UUID | null;
  lastSeenAt: IsoDateTime;
}

export interface Task extends TenantScoped {
  siteId: UUID;
  externalId: string;
  title: string;
  productionLine: string;
  status: "queued" | "assigned" | "executing" | "completed" | "cancelled" | "at_risk";
  priority: 1 | 2 | 3 | 4 | 5;
  deadline: IsoDateTime;
  durationMinutes: number;
  estimatedEnergyKwh: number;
  requiredCapabilities: string[];
  assignedVehicleId: UUID | null;
  riskScore: number;
}

export interface PlanAction {
  id: UUID;
  planId: UUID;
  sequence: number;
  actionType: "assign_task" | "charge" | "defer_charge" | "hold" | "manual_review";
  assetId: UUID | null;
  taskId: UUID | null;
  chargerId: UUID | null;
  startsAt: IsoDateTime;
  endsAt: IsoDateTime;
  powerKw: number | null;
  reasonCode: string;
  explanation: string;
  confidence: number;
}

export type PlanStatus =
  | "draft"
  | "generated"
  | "review_required"
  | "approved"
  | "published"
  | "superseded"
  | "expired"
  | "rejected"
  | "infeasible";

export interface OptimizationPlan extends TenantScoped {
  siteId: UUID;
  version: number;
  inputSnapshotId: UUID;
  optimizerVersion: string;
  solverVersion: string;
  validFrom: IsoDateTime;
  validUntil: IsoDateTime;
  status: PlanStatus;
  supersedesPlanId: UUID | null;
  objectiveValue: number | null;
  inputHash: string;
  actions: PlanAction[];
}

export type CommandStatus =
  | "draft"
  | "validated"
  | "authorized"
  | "queued"
  | "dispatched"
  | "acknowledged"
  | "executing"
  | "succeeded"
  | "rejected"
  | "expired"
  | "cancelled"
  | "failed"
  | "rolled_back"
  | "shadow_dispatched";

export interface Command extends TenantScoped {
  siteId: UUID;
  assetId: UUID;
  planId: UUID;
  planVersion: number;
  commandType: "set_charging_power" | "start_charging" | "stop_charging" | "dispatch_task";
  payload: Readonly<Record<string, unknown>>;
  status: CommandStatus;
  validFrom: IsoDateTime;
  validUntil: IsoDateTime;
  idempotencyKey: string;
  shadowMode: boolean;
  rejectionReasons: string[];
}

export interface RoiSummary {
  tenantId: UUID;
  siteId: UUID;
  periodStart: IsoDateTime;
  periodEnd: IsoDateTime;
  currency: CurrencyCode;
  actualCostMinor: number;
  shadowCostMinor: number;
  energySavingsMinor: number;
  peakAvoidanceMinor: number;
  downtimeAvoidanceMinor: number;
  batteryDegradationSavingMinor: number;
  totalSavingMinor: number;
  peakReductionKw: number;
  confidence: number;
  evidence: "measured" | "calculated" | "estimated" | "assumed";
  baselineVersion: number;
  tariffVersion: number;
  assumptions: string[];
}

export const isSoc = (value: number): boolean => Number.isFinite(value) && value >= 0 && value <= 1;
