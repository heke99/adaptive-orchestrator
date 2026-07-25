import { createHash, randomUUID } from "node:crypto";
import type {
  Charger,
  Command,
  OptimizationPlan,
  PlanAction,
  Site,
  Task,
  Vehicle,
} from "@adaptive/canonical-model";

export const DEMO_TENANT_ID = "00000000-0000-4000-8000-000000000001";
export const DEMO_SITE_ID = "00000000-0000-4000-8000-000000000101";
const now = "2026-07-25T12:00:00.000Z";

export interface OptimizationRun {
  id: string;
  tenantId: string;
  siteId: string;
  status: "requested" | "completed" | "infeasible" | "failed";
  requestedAt: string;
  completedAt: string | null;
  planId: string | null;
  diagnostic: string | null;
}

export interface Connector {
  id: string;
  tenantId: string;
  siteId: string;
  kind: string;
  name: string;
  status: "configured" | "tested" | "active" | "error";
  health: "unknown" | "healthy" | "unhealthy";
}

export interface Override {
  id: string;
  tenantId: string;
  siteId: string;
  reason: string;
  active: boolean;
  createdAt: string;
}

export interface AuditEntry {
  id: string;
  tenantId: string;
  siteId: string | null;
  action: string;
  resourceType: string;
  resourceId: string;
  occurredAt: string;
  metadata: Readonly<Record<string, unknown>>;
}

export class MemoryStore {
  readonly sites = new Map<string, Site>();
  readonly vehicles = new Map<string, Vehicle>();
  readonly chargers = new Map<string, Charger>();
  readonly tasks = new Map<string, Task>();
  readonly runs = new Map<string, OptimizationRun>();
  readonly plans = new Map<string, OptimizationPlan>();
  readonly commands = new Map<string, Command>();
  readonly connectors = new Map<string, Connector>();
  readonly overrides = new Map<string, Override>();
  readonly audit: AuditEntry[] = [];
  readonly idempotency = new Map<string, string>();

  constructor(seed = true) {
    if (seed) this.seedDemo();
  }

  private seedDemo(): void {
    this.sites.set(DEMO_SITE_ID, {
      id: DEMO_SITE_ID,
      tenantId: DEMO_TENANT_ID,
      name: "Linköping Pilot Site",
      code: "LKP-01",
      timezone: "Europe/Stockholm",
      status: "active",
      gridLimitKw: 450,
      createdAt: now,
      updatedAt: now,
    });

    for (let index = 1; index <= 20; index += 1) {
      const suffix = String(200 + index).padStart(12, "0");
      const id = `00000000-0000-4000-8000-${suffix}`;
      this.vehicles.set(id, {
        id,
        tenantId: DEMO_TENANT_ID,
        siteId: DEMO_SITE_ID,
        externalId: `AGV-${String(index).padStart(2, "0")}`,
        name: `AGV ${String(index).padStart(2, "0")}`,
        vehicleType: "agv",
        status: index === 17 ? "faulted" : index % 4 === 0 ? "charging" : "available",
        controllable: index !== 17,
        capabilities: index % 3 === 0 ? ["pallet", "heavy"] : ["pallet"],
        soc: Math.max(0.14, 0.91 - index * 0.031),
        soh: 0.98 - index * 0.003,
        temperatureC: 25 + (index % 7),
        maxChargingPowerKw: 22,
        currentTaskId: null,
        nextTaskId: null,
        lastSeenAt: now,
        createdAt: now,
        updatedAt: now,
      });
    }

    for (let index = 1; index <= 10; index += 1) {
      const suffix = String(300 + index).padStart(12, "0");
      const id = `00000000-0000-4000-8000-${suffix}`;
      this.chargers.set(id, {
        id,
        tenantId: DEMO_TENANT_ID,
        siteId: DEMO_SITE_ID,
        externalId: `CH-${String(index).padStart(2, "0")}`,
        name: `Charger ${String(index).padStart(2, "0")}`,
        status: index === 8 ? "faulted" : index <= 5 ? "charging" : "available",
        connectorCount: 1,
        maxPowerKw: 22,
        activePowerKw: index <= 5 && index !== 8 ? 17.5 : 0,
        connectedVehicleId:
          index <= 5
            ? `00000000-0000-4000-8000-${String(200 + index * 4).padStart(12, "0")}`
            : null,
        lastSeenAt: now,
        createdAt: now,
        updatedAt: now,
      });
    }

    for (let index = 1; index <= 120; index += 1) {
      const suffix = String(1000 + index).padStart(12, "0");
      const id = `00000000-0000-4000-8000-${suffix}`;
      this.tasks.set(id, {
        id,
        tenantId: DEMO_TENANT_ID,
        siteId: DEMO_SITE_ID,
        externalId: `WO-${String(index).padStart(4, "0")}`,
        title: `Material transfer ${index}`,
        productionLine: index % 2 === 0 ? "Line A" : "Line B",
        status: index <= 6 ? "at_risk" : "queued",
        priority: index <= 6 ? 5 : index % 4 === 0 ? 4 : 3,
        deadline: new Date(Date.parse(now) + (20 + index * 4) * 60_000).toISOString(),
        durationMinutes: 10 + (index % 4) * 5,
        estimatedEnergyKwh: 0.7 + (index % 5) * 0.2,
        requiredCapabilities: index % 7 === 0 ? ["pallet", "heavy"] : ["pallet"],
        assignedVehicleId: null,
        riskScore: index <= 6 ? 0.82 : Math.max(0.04, 0.4 - index / 500),
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  listForTenant<T extends { tenantId: string }>(items: Iterable<T>, tenantId: string): T[] {
    return [...items].filter((item) => item.tenantId === tenantId);
  }

  hasSiteAccess(tenantId: string, siteId: string): boolean {
    return this.sites.get(siteId)?.tenantId === tenantId;
  }

  recordAudit(
    tenantId: string,
    siteId: string | null,
    action: string,
    resourceType: string,
    resourceId: string,
    metadata: Readonly<Record<string, unknown>> = {},
  ): void {
    this.audit.unshift({
      id: randomUUID(),
      tenantId,
      siteId,
      action,
      resourceType,
      resourceId,
      occurredAt: new Date().toISOString(),
      metadata,
    });
  }

  inputHash(input: unknown): string {
    return createHash("sha256").update(JSON.stringify(input)).digest("hex");
  }

  createPlan(input: {
    tenantId: string;
    siteId: string;
    runId: string;
    status: "generated" | "review_required" | "infeasible";
    optimizerVersion: string;
    solverVersion: string;
    objectiveValue: number | null;
    actions: Omit<PlanAction, "id" | "planId">[];
    inputSnapshot: unknown;
  }): OptimizationPlan {
    const id = randomUUID();
    const existing = this.listForTenant(this.plans.values(), input.tenantId).filter(
      (plan) => plan.siteId === input.siteId,
    );
    const version = Math.max(0, ...existing.map((plan) => plan.version)) + 1;
    const createdAt = new Date().toISOString();
    const plan: OptimizationPlan = {
      id,
      tenantId: input.tenantId,
      siteId: input.siteId,
      version,
      inputSnapshotId: randomUUID(),
      optimizerVersion: input.optimizerVersion,
      solverVersion: input.solverVersion,
      createdAt,
      updatedAt: createdAt,
      validFrom: createdAt,
      validUntil: new Date(Date.parse(createdAt) + 8 * 60 * 60_000).toISOString(),
      status: input.status === "generated" ? "review_required" : input.status,
      supersedesPlanId: existing.at(-1)?.id ?? null,
      objectiveValue: input.objectiveValue,
      inputHash: this.inputHash(input.inputSnapshot),
      actions: input.actions.map((action) => ({ ...action, id: randomUUID(), planId: id })),
    };
    this.plans.set(id, plan);
    const run = this.runs.get(input.runId);
    if (run) {
      run.planId = id;
      run.status = input.status === "infeasible" ? "infeasible" : "completed";
      run.completedAt = createdAt;
    }
    this.recordAudit(input.tenantId, input.siteId, "plan.created", "plan", id, { version });
    return plan;
  }
}
