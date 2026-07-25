import { randomUUID } from "node:crypto";
import cors from "@fastify/cors";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import Fastify, { type FastifyInstance, type FastifyRequest } from "fastify";
import { z } from "zod";
import type { Charger, Command, Site, Task, Vehicle } from "@adaptive/canonical-model";
import { CommandRequestSchema, TelemetryBatchSchema } from "@adaptive/contracts";
import { evaluateCommand } from "@adaptive/policy-model";
import { calculateRoi } from "@adaptive/roi-model";
import {
  createHttpOptimizerClient,
  type OptimizerClient,
  type OptimizerResult,
} from "./optimizer-client.js";
import {
  DEMO_SITE_ID,
  DEMO_TENANT_ID,
  MemoryStore,
  type Connector,
  type OptimizationRun,
  type Override,
} from "./store.js";

const UUID = z.string().uuid();
const siteParams = z.object({ siteId: UUID });
const idParams = z
  .object({ vehicleId: UUID })
  .or(z.object({ chargerId: UUID }))
  .or(z.object({ taskId: UUID }));

export interface AppOptions {
  store?: MemoryStore;
  optimizer?: OptimizerClient;
  demoToken?: string;
  optimizerUrl?: string;
  logger?: boolean;
}

function tenantId(request: FastifyRequest): string {
  const header = request.headers["x-tenant-id"];
  if (typeof header !== "string" || !UUID.safeParse(header).success) {
    throw Object.assign(new Error("Valid x-tenant-id header required"), { statusCode: 400 });
  }
  return header;
}

function requireSite(store: MemoryStore, tenant: string, siteId: string): void {
  if (!store.hasSiteAccess(tenant, siteId)) {
    throw Object.assign(new Error("Site not found"), { statusCode: 404 });
  }
}

export async function buildApp(options: AppOptions = {}): Promise<FastifyInstance> {
  const store = options.store ?? new MemoryStore();
  const optimizer =
    options.optimizer ??
    createHttpOptimizerClient(
      options.optimizerUrl ?? process.env.OPTIMIZER_URL ?? "http://localhost:8100",
    );
  const demoToken =
    options.demoToken ?? process.env.CONTROL_API_DEMO_TOKEN ?? "local-shadow-token-change-me";
  const app = Fastify({ logger: options.logger ?? false });

  await app.register(cors, { origin: true });
  await app.register(swagger, {
    openapi: {
      info: {
        title: "Adaptive Orchestrator Control API",
        version: "0.1.0",
        description: "Canonical multi-tenant shadow-mode control plane.",
      },
      servers: [{ url: "http://localhost:8000" }],
    },
  });
  await app.register(swaggerUi, { routePrefix: "/docs" });

  app.addHook("preHandler", async (request, reply) => {
    const publicPath =
      request.url === "/health" ||
      request.url === "/ready" ||
      request.url === "/metrics" ||
      request.url.startsWith("/docs") ||
      request.url === "/documentation/json";
    if (publicPath) return;
    if (request.headers.authorization !== `Bearer ${demoToken}`) {
      await reply.code(401).send({ code: "unauthorized", message: "Bearer token required" });
      return reply;
    }
    tenantId(request);
  });

  app.setErrorHandler((error, _request, reply) => {
    const candidate = error as { statusCode?: unknown };
    const statusCode = typeof candidate.statusCode === "number" ? candidate.statusCode : 500;
    const message = error instanceof Error ? error.message : "Invalid request";
    void reply.code(statusCode).send({
      code: statusCode >= 500 ? "internal_error" : "invalid_request",
      message: statusCode >= 500 ? "The operation could not be completed." : message,
    });
  });

  app.get("/health", async () => ({ status: "ok", service: "control-api" }));
  app.get("/ready", async () => ({
    status: "ready",
    dependencies: { store: "ready", optimizer: "checked_on_request" },
  }));
  app.get("/metrics", async (_request, reply) => {
    const body = [
      "# HELP adaptive_control_api_up Whether the control API process is up.",
      "# TYPE adaptive_control_api_up gauge",
      "adaptive_control_api_up 1",
      "# HELP adaptive_plans_total Plans held by this process.",
      "# TYPE adaptive_plans_total gauge",
      `adaptive_plans_total ${store.plans.size}`,
      "# HELP adaptive_commands_total Commands held by this process.",
      "# TYPE adaptive_commands_total gauge",
      `adaptive_commands_total ${store.commands.size}`,
      "",
    ].join("\n");
    return reply.type("text/plain; version=0.0.4").send(body);
  });

  app.get("/api/v1/demo/context", async () => ({
    tenantId: DEMO_TENANT_ID,
    siteId: DEMO_SITE_ID,
    mode: "shadow",
  }));

  app.post("/api/v1/sites", async (request, reply) => {
    const tenant = tenantId(request);
    const body = z
      .object({
        name: z.string().min(2),
        code: z.string().min(2),
        timezone: z.string().min(3),
        gridLimitKw: z.number().positive(),
      })
      .parse(request.body);
    const stamp = new Date().toISOString();
    const site: Site = {
      id: randomUUID(),
      tenantId: tenant,
      name: body.name,
      code: body.code,
      timezone: body.timezone,
      gridLimitKw: body.gridLimitKw,
      status: "active",
      createdAt: stamp,
      updatedAt: stamp,
    };
    store.sites.set(site.id, site);
    store.recordAudit(tenant, site.id, "site.created", "site", site.id);
    return reply.code(201).send(site);
  });

  app.get("/api/v1/sites", async (request) =>
    store.listForTenant(store.sites.values(), tenantId(request)),
  );

  app.get("/api/v1/sites/:siteId", async (request) => {
    const tenant = tenantId(request);
    const { siteId } = siteParams.parse(request.params);
    requireSite(store, tenant, siteId);
    return store.sites.get(siteId);
  });

  app.patch("/api/v1/sites/:siteId", async (request) => {
    const tenant = tenantId(request);
    const { siteId } = siteParams.parse(request.params);
    requireSite(store, tenant, siteId);
    const update = z
      .object({
        name: z.string().min(2).optional(),
        status: z.enum(["active", "paused", "decommissioned"]).optional(),
        gridLimitKw: z.number().positive().optional(),
      })
      .parse(request.body);
    const current = store.sites.get(siteId);
    if (!current) throw new Error("Site disappeared");
    const next: Site = {
      ...current,
      name: update.name ?? current.name,
      status: update.status ?? current.status,
      gridLimitKw: update.gridLimitKw ?? current.gridLimitKw,
      updatedAt: new Date().toISOString(),
    };
    store.sites.set(siteId, next);
    store.recordAudit(tenant, siteId, "site.updated", "site", siteId, update);
    return next;
  });

  app.post("/api/v1/sites/:siteId/vehicles", async (request, reply) => {
    const tenant = tenantId(request);
    const { siteId } = siteParams.parse(request.params);
    requireSite(store, tenant, siteId);
    const body = z
      .object({
        externalId: z.string().min(1),
        name: z.string().min(1),
        vehicleType: z.enum(["agv", "amr", "forklift", "manual_forklift"]),
        capabilities: z.array(z.string()).default([]),
        maxChargingPowerKw: z.number().positive(),
      })
      .parse(request.body);
    const stamp = new Date().toISOString();
    const vehicle: Vehicle = {
      ...body,
      id: randomUUID(),
      tenantId: tenant,
      siteId,
      status: "offline",
      controllable: false,
      soc: 0,
      soh: 1,
      temperatureC: 20,
      currentTaskId: null,
      nextTaskId: null,
      lastSeenAt: stamp,
      createdAt: stamp,
      updatedAt: stamp,
    };
    store.vehicles.set(vehicle.id, vehicle);
    store.recordAudit(tenant, siteId, "vehicle.created", "vehicle", vehicle.id);
    return reply.code(201).send(vehicle);
  });

  app.get("/api/v1/sites/:siteId/vehicles", async (request) => {
    const tenant = tenantId(request);
    const { siteId } = siteParams.parse(request.params);
    requireSite(store, tenant, siteId);
    return store
      .listForTenant(store.vehicles.values(), tenant)
      .filter((vehicle) => vehicle.siteId === siteId);
  });

  app.get("/api/v1/vehicles/:vehicleId", async (request) => {
    const tenant = tenantId(request);
    const params = idParams.parse(request.params);
    if (!("vehicleId" in params)) throw new Error("Invalid route");
    const vehicle = store.vehicles.get(params.vehicleId);
    if (!vehicle || vehicle.tenantId !== tenant)
      throw Object.assign(new Error("Vehicle not found"), { statusCode: 404 });
    return vehicle;
  });

  app.patch("/api/v1/vehicles/:vehicleId", async (request) => {
    const tenant = tenantId(request);
    const { vehicleId } = z.object({ vehicleId: UUID }).parse(request.params);
    const vehicle = store.vehicles.get(vehicleId);
    if (!vehicle || vehicle.tenantId !== tenant)
      throw Object.assign(new Error("Vehicle not found"), { statusCode: 404 });
    const update = z
      .object({
        name: z.string().min(1).optional(),
        controllable: z.boolean().optional(),
        status: z.enum(["available", "busy", "charging", "faulted", "offline"]).optional(),
      })
      .parse(request.body);
    const next: Vehicle = {
      ...vehicle,
      name: update.name ?? vehicle.name,
      controllable: update.controllable ?? vehicle.controllable,
      status: update.status ?? vehicle.status,
      updatedAt: new Date().toISOString(),
    };
    store.vehicles.set(vehicleId, next);
    return next;
  });

  app.post("/api/v1/sites/:siteId/chargers", async (request, reply) => {
    const tenant = tenantId(request);
    const { siteId } = siteParams.parse(request.params);
    requireSite(store, tenant, siteId);
    const body = z
      .object({
        externalId: z.string().min(1),
        name: z.string().min(1),
        connectorCount: z.number().int().positive(),
        maxPowerKw: z.number().positive(),
      })
      .parse(request.body);
    const stamp = new Date().toISOString();
    const charger: Charger = {
      ...body,
      id: randomUUID(),
      tenantId: tenant,
      siteId,
      status: "offline",
      activePowerKw: 0,
      connectedVehicleId: null,
      lastSeenAt: stamp,
      createdAt: stamp,
      updatedAt: stamp,
    };
    store.chargers.set(charger.id, charger);
    return reply.code(201).send(charger);
  });

  app.get("/api/v1/sites/:siteId/chargers", async (request) => {
    const tenant = tenantId(request);
    const { siteId } = siteParams.parse(request.params);
    requireSite(store, tenant, siteId);
    return store
      .listForTenant(store.chargers.values(), tenant)
      .filter((charger) => charger.siteId === siteId);
  });

  app.get("/api/v1/chargers/:chargerId", async (request) => {
    const tenant = tenantId(request);
    const { chargerId } = z.object({ chargerId: UUID }).parse(request.params);
    const charger = store.chargers.get(chargerId);
    if (!charger || charger.tenantId !== tenant)
      throw Object.assign(new Error("Charger not found"), { statusCode: 404 });
    return charger;
  });

  app.patch("/api/v1/chargers/:chargerId", async (request) => {
    const tenant = tenantId(request);
    const { chargerId } = z.object({ chargerId: UUID }).parse(request.params);
    const charger = store.chargers.get(chargerId);
    if (!charger || charger.tenantId !== tenant)
      throw Object.assign(new Error("Charger not found"), { statusCode: 404 });
    const update = z
      .object({
        name: z.string().min(1).optional(),
        status: z.enum(["available", "charging", "faulted", "offline"]).optional(),
        maxPowerKw: z.number().positive().optional(),
      })
      .parse(request.body);
    const next: Charger = {
      ...charger,
      name: update.name ?? charger.name,
      status: update.status ?? charger.status,
      maxPowerKw: update.maxPowerKw ?? charger.maxPowerKw,
      updatedAt: new Date().toISOString(),
    };
    store.chargers.set(chargerId, next);
    return next;
  });

  app.post("/api/v1/sites/:siteId/tasks", async (request, reply) => {
    const tenant = tenantId(request);
    const { siteId } = siteParams.parse(request.params);
    requireSite(store, tenant, siteId);
    const body = z
      .object({
        externalId: z.string().min(1),
        title: z.string().min(1),
        productionLine: z.string().min(1),
        priority: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
        deadline: z.string().datetime({ offset: true }),
        durationMinutes: z.number().int().positive(),
        estimatedEnergyKwh: z.number().nonnegative(),
        requiredCapabilities: z.array(z.string()).default([]),
      })
      .parse(request.body);
    const stamp = new Date().toISOString();
    const task: Task = {
      ...body,
      id: randomUUID(),
      tenantId: tenant,
      siteId,
      status: "queued",
      assignedVehicleId: null,
      riskScore: 0,
      createdAt: stamp,
      updatedAt: stamp,
    };
    store.tasks.set(task.id, task);
    store.recordAudit(tenant, siteId, "task.created", "task", task.id);
    return reply.code(201).send(task);
  });

  app.get("/api/v1/sites/:siteId/tasks", async (request) => {
    const tenant = tenantId(request);
    const { siteId } = siteParams.parse(request.params);
    requireSite(store, tenant, siteId);
    return store
      .listForTenant(store.tasks.values(), tenant)
      .filter((task) => task.siteId === siteId);
  });

  app.patch("/api/v1/tasks/:taskId", async (request) => {
    const tenant = tenantId(request);
    const { taskId } = z.object({ taskId: UUID }).parse(request.params);
    const task = store.tasks.get(taskId);
    if (!task || task.tenantId !== tenant)
      throw Object.assign(new Error("Task not found"), { statusCode: 404 });
    const update = z
      .object({
        priority: z
          .union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)])
          .optional(),
        deadline: z.string().datetime({ offset: true }).optional(),
        assignedVehicleId: UUID.nullable().optional(),
        status: z
          .enum(["queued", "assigned", "executing", "completed", "cancelled", "at_risk"])
          .optional(),
      })
      .parse(request.body);
    const next: Task = {
      ...task,
      priority: update.priority ?? task.priority,
      deadline: update.deadline ?? task.deadline,
      assignedVehicleId:
        update.assignedVehicleId === undefined ? task.assignedVehicleId : update.assignedVehicleId,
      status: update.status ?? task.status,
      updatedAt: new Date().toISOString(),
    };
    store.tasks.set(taskId, next);
    store.recordAudit(tenant, task.siteId, "task.updated", "task", taskId, update);
    return next;
  });

  app.post("/api/v1/tasks/:taskId/cancel", async (request) => {
    const tenant = tenantId(request);
    const { taskId } = z.object({ taskId: UUID }).parse(request.params);
    const task = store.tasks.get(taskId);
    if (!task || task.tenantId !== tenant)
      throw Object.assign(new Error("Task not found"), { statusCode: 404 });
    const next: Task = { ...task, status: "cancelled", updatedAt: new Date().toISOString() };
    store.tasks.set(taskId, next);
    store.recordAudit(tenant, task.siteId, "task.cancelled", "task", taskId);
    return next;
  });

  app.post("/api/v1/edge/telemetry/batch", async (request, reply) => {
    const tenant = tenantId(request);
    const batch = TelemetryBatchSchema.parse(request.body);
    if (batch.items.some((item) => item.tenant_id !== tenant)) {
      return reply.code(403).send({ code: "tenant_mismatch" });
    }
    const accepted = batch.items.filter((item) => !store.idempotency.has(item.idempotency_key));
    for (const item of accepted) store.idempotency.set(item.idempotency_key, item.asset_id);
    return reply.code(202).send({
      accepted: accepted.length,
      duplicates: batch.items.length - accepted.length,
      invalid: 0,
    });
  });

  app.get("/api/v1/assets/:assetId/telemetry", async (request) => {
    const tenant = tenantId(request);
    const { assetId } = z.object({ assetId: UUID }).parse(request.params);
    const vehicle = store.vehicles.get(assetId);
    const charger = store.chargers.get(assetId);
    const asset = vehicle ?? charger;
    if (!asset || asset.tenantId !== tenant)
      throw Object.assign(new Error("Asset not found"), { statusCode: 404 });
    return { assetId, current: asset, freshness: "current" };
  });

  app.get("/api/v1/sites/:siteId/energy-series", async (request) => {
    const tenant = tenantId(request);
    const { siteId } = siteParams.parse(request.params);
    requireSite(store, tenant, siteId);
    return Array.from({ length: 24 }, (_, index) => ({
      timestamp: new Date(Date.parse("2026-07-25T00:00:00.000Z") + index * 3_600_000).toISOString(),
      siteLoadKw: 240 + Math.round(35 * Math.sin(index / 3)),
      chargingLoadKw: index >= 7 && index <= 16 ? 88 - (index % 3) * 8 : 34,
      gridImportKw: index >= 7 && index <= 16 ? 328 - (index % 3) * 8 : 274,
      gridLimitKw: 450,
      optimizedGridImportKw: index >= 7 && index <= 16 ? 298 : 264,
      priceMinorPerKwh: index >= 8 && index <= 11 ? 180 : 82,
    }));
  });

  app.post("/api/v1/sites/:siteId/optimization-runs", async (request, reply) => {
    const tenant = tenantId(request);
    const { siteId } = siteParams.parse(request.params);
    requireSite(store, tenant, siteId);
    const body = z
      .object({ horizonMinutes: z.number().int().min(60).max(1440).default(480) })
      .default({ horizonMinutes: 480 })
      .parse(request.body ?? {});
    const run: OptimizationRun = {
      id: randomUUID(),
      tenantId: tenant,
      siteId,
      status: "requested",
      requestedAt: new Date().toISOString(),
      completedAt: null,
      planId: null,
      diagnostic: null,
    };
    store.runs.set(run.id, run);
    const site = store.sites.get(siteId);
    if (!site) throw new Error("Site disappeared");
    const input = {
      tenant_id: tenant,
      site_id: siteId,
      now: new Date().toISOString(),
      horizon_minutes: body.horizonMinutes,
      slot_minutes: 5,
      grid_limit_kw: site.gridLimitKw,
      base_load_kw: Array.from({ length: body.horizonMinutes / 5 }, () => 250),
      vehicles: store
        .listForTenant(store.vehicles.values(), tenant)
        .filter((vehicle) => vehicle.siteId === siteId),
      chargers: store
        .listForTenant(store.chargers.values(), tenant)
        .filter((charger) => charger.siteId === siteId),
      tasks: store
        .listForTenant(store.tasks.values(), tenant)
        .filter((task) => task.siteId === siteId && task.status !== "cancelled"),
      energy_prices: Array.from({ length: body.horizonMinutes / 5 }, (_, index) =>
        index < 24 ? 1.6 : 0.8,
      ),
    };
    let result: OptimizerResult;
    try {
      result = await optimizer(input);
    } catch (error) {
      run.status = "failed";
      run.diagnostic = error instanceof Error ? error.message : "Optimizer unavailable";
      return reply.code(503).send({
        code: "optimizer_unavailable",
        runId: run.id,
        message: "The optimization run could not be completed.",
      });
    }
    const plan = store.createPlan({
      tenantId: tenant,
      siteId,
      runId: run.id,
      status: result.status,
      optimizerVersion: result.optimizerVersion,
      solverVersion: result.solverVersion,
      objectiveValue: result.objectiveValue,
      actions: result.actions,
      inputSnapshot: input,
    });
    return reply.code(201).send({ run, plan });
  });

  app.get("/api/v1/optimization-runs/:runId", async (request) => {
    const tenant = tenantId(request);
    const { runId } = z.object({ runId: UUID }).parse(request.params);
    const run = store.runs.get(runId);
    if (!run || run.tenantId !== tenant)
      throw Object.assign(new Error("Optimization run not found"), { statusCode: 404 });
    return run;
  });

  app.get("/api/v1/sites/:siteId/current-plan", async (request) => {
    const tenant = tenantId(request);
    const { siteId } = siteParams.parse(request.params);
    requireSite(store, tenant, siteId);
    return (
      store
        .listForTenant(store.plans.values(), tenant)
        .filter(
          (plan) => plan.siteId === siteId && !["superseded", "expired"].includes(plan.status),
        )
        .sort((a, b) => b.version - a.version)[0] ?? null
    );
  });

  app.get("/api/v1/plans/:planId", async (request) => {
    const tenant = tenantId(request);
    const { planId } = z.object({ planId: UUID }).parse(request.params);
    const plan = store.plans.get(planId);
    if (!plan || plan.tenantId !== tenant)
      throw Object.assign(new Error("Plan not found"), { statusCode: 404 });
    return plan;
  });

  for (const action of ["approve", "reject", "publish"] as const) {
    app.post(`/api/v1/plans/:planId/${action}`, async (request) => {
      const tenant = tenantId(request);
      const { planId } = z.object({ planId: UUID }).parse(request.params);
      const plan = store.plans.get(planId);
      if (!plan || plan.tenantId !== tenant)
        throw Object.assign(new Error("Plan not found"), { statusCode: 404 });
      if (action === "approve" && plan.status !== "review_required")
        throw Object.assign(new Error("Only review-required plans can be approved"), {
          statusCode: 409,
        });
      if (action === "publish" && plan.status !== "approved")
        throw Object.assign(new Error("Only approved plans can be published"), { statusCode: 409 });
      const reason = z.object({ reason: z.string().min(2).optional() }).parse(request.body ?? {});
      plan.status =
        action === "approve" ? "approved" : action === "publish" ? "published" : "rejected";
      plan.updatedAt = new Date().toISOString();
      store.recordAudit(tenant, plan.siteId, `plan.${action}`, "plan", planId, reason);
      return plan;
    });
  }

  app.post("/api/v1/commands", async (request, reply) => {
    const tenant = tenantId(request);
    const body = CommandRequestSchema.parse(request.body);
    if (body.tenant_id !== tenant)
      return reply.code(403).send({ code: "tenant_mismatch", message: "Tenant does not match." });
    requireSite(store, tenant, body.site_id);
    const duplicateId = store.idempotency.get(body.idempotency_key);
    if (duplicateId) {
      const duplicate = store.commands.get(duplicateId);
      return reply.code(200).send(duplicate);
    }
    const plan = store.plans.get(body.plan_id);
    const site = store.sites.get(body.site_id);
    const vehicle = store.vehicles.get(body.asset_id);
    const charger = store.chargers.get(body.asset_id);
    if (!plan || !site)
      return reply
        .code(409)
        .send({ code: "plan_or_site_missing", message: "Plan is not current." });
    const decision = evaluateCommand(body, {
      now: new Date(),
      tenantId: tenant,
      siteId: site.id,
      currentPlanId: plan.id,
      currentPlanVersion: plan.version,
      telemetryAgeSeconds: Math.max(
        0,
        (Date.now() - Date.parse(vehicle?.lastSeenAt ?? charger?.lastSeenAt ?? "1970-01-01")) /
          1000,
      ),
      maxTelemetryAgeSeconds: 120,
      assetControllable: vehicle?.controllable ?? charger?.status !== "offline",
      adapterHealthy: (vehicle?.status ?? charger?.status) !== "offline",
      manualOverrideActive: [...store.overrides.values()].some(
        (override) => override.siteId === site.id && override.active,
      ),
      assetTemperatureC: vehicle?.temperatureC ?? null,
      maximumTemperatureC: 50,
      vehicleSoc: vehicle?.soc ?? null,
      minimumSoc: 0.15,
      siteBaseLoadKw: 250,
      siteGridLimitKw: site.gridLimitKw,
      assetMaximumPowerKw: vehicle?.maxChargingPowerKw ?? charger?.maxPowerKw ?? 0,
      authorizedCommandTypes: [
        "set_charging_power",
        "start_charging",
        "stop_charging",
        "dispatch_task",
      ],
      recentlyUsedIdempotencyKeys: new Set(store.idempotency.keys()),
    });
    const stamp = new Date().toISOString();
    const command: Command = {
      id: randomUUID(),
      tenantId: tenant,
      siteId: body.site_id,
      assetId: body.asset_id,
      planId: body.plan_id,
      planVersion: body.plan_version,
      commandType: body.command_type,
      payload: body.payload,
      status: decision.allowed ? "shadow_dispatched" : "rejected",
      validFrom: body.valid_from,
      validUntil: body.valid_until,
      idempotencyKey: body.idempotency_key,
      shadowMode: true,
      rejectionReasons: decision.reasons,
      createdAt: stamp,
      updatedAt: stamp,
    };
    store.commands.set(command.id, command);
    store.idempotency.set(command.idempotencyKey, command.id);
    store.recordAudit(tenant, body.site_id, `command.${command.status}`, "command", command.id, {
      reasons: decision.reasons,
    });
    return reply.code(decision.allowed ? 202 : 409).send(command);
  });

  app.get("/api/v1/commands/:commandId", async (request) => {
    const tenant = tenantId(request);
    const { commandId } = z.object({ commandId: UUID }).parse(request.params);
    const command = store.commands.get(commandId);
    if (!command || command.tenantId !== tenant)
      throw Object.assign(new Error("Command not found"), { statusCode: 404 });
    return command;
  });

  app.post("/api/v1/commands/:commandId/cancel", async (request) => {
    const tenant = tenantId(request);
    const { commandId } = z.object({ commandId: UUID }).parse(request.params);
    const command = store.commands.get(commandId);
    if (!command || command.tenantId !== tenant)
      throw Object.assign(new Error("Command not found"), { statusCode: 404 });
    if (["succeeded", "failed", "cancelled"].includes(command.status))
      throw Object.assign(new Error("Command is terminal"), { statusCode: 409 });
    command.status = "cancelled";
    command.updatedAt = new Date().toISOString();
    return command;
  });

  app.post("/api/v1/sites/:siteId/overrides", async (request, reply) => {
    const tenant = tenantId(request);
    const { siteId } = siteParams.parse(request.params);
    requireSite(store, tenant, siteId);
    const { reason } = z.object({ reason: z.string().min(3) }).parse(request.body);
    const override: Override = {
      id: randomUUID(),
      tenantId: tenant,
      siteId,
      reason,
      active: true,
      createdAt: new Date().toISOString(),
    };
    store.overrides.set(override.id, override);
    store.recordAudit(tenant, siteId, "override.activated", "override", override.id, { reason });
    return reply.code(201).send(override);
  });

  app.delete("/api/v1/sites/:siteId/overrides/:overrideId", async (request, reply) => {
    const tenant = tenantId(request);
    const { siteId, overrideId } = z
      .object({ siteId: UUID, overrideId: UUID })
      .parse(request.params);
    requireSite(store, tenant, siteId);
    const override = store.overrides.get(overrideId);
    if (!override || override.tenantId !== tenant || override.siteId !== siteId)
      return reply.code(404).send({ code: "override_not_found" });
    override.active = false;
    store.recordAudit(tenant, siteId, "override.released", "override", override.id);
    return reply.code(204).send();
  });

  app.post("/api/v1/sites/:siteId/connectors", async (request, reply) => {
    const tenant = tenantId(request);
    const { siteId } = siteParams.parse(request.params);
    requireSite(store, tenant, siteId);
    const body = z
      .object({
        kind: z.enum([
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
        ]),
        name: z.string().min(2),
      })
      .parse(request.body);
    const connector: Connector = {
      id: randomUUID(),
      tenantId: tenant,
      siteId,
      kind: body.kind,
      name: body.name,
      status: "configured",
      health: "unknown",
    };
    store.connectors.set(connector.id, connector);
    return reply.code(201).send(connector);
  });

  app.post("/api/v1/connectors/:connectorId/test", async (request) => {
    const tenant = tenantId(request);
    const { connectorId } = z.object({ connectorId: UUID }).parse(request.params);
    const connector = store.connectors.get(connectorId);
    if (!connector || connector.tenantId !== tenant)
      throw Object.assign(new Error("Connector not found"), { statusCode: 404 });
    connector.status = "tested";
    connector.health = "healthy";
    return { connector, checks: ["configuration", "mock_contract", "tenant_mapping"] };
  });

  app.post("/api/v1/connectors/:connectorId/activate", async (request) => {
    const tenant = tenantId(request);
    const { connectorId } = z.object({ connectorId: UUID }).parse(request.params);
    const connector = store.connectors.get(connectorId);
    if (!connector || connector.tenantId !== tenant)
      throw Object.assign(new Error("Connector not found"), { statusCode: 404 });
    if (connector.health !== "healthy")
      throw Object.assign(new Error("Connector must pass its test"), { statusCode: 409 });
    connector.status = "active";
    return connector;
  });

  app.get("/api/v1/connectors/:connectorId/health", async (request) => {
    const tenant = tenantId(request);
    const { connectorId } = z.object({ connectorId: UUID }).parse(request.params);
    const connector = store.connectors.get(connectorId);
    if (!connector || connector.tenantId !== tenant)
      throw Object.assign(new Error("Connector not found"), { statusCode: 404 });
    return { id: connector.id, status: connector.status, health: connector.health };
  });

  app.get("/api/v1/sites/:siteId/roi", async (request) => {
    const tenant = tenantId(request);
    const { siteId } = siteParams.parse(request.params);
    requireSite(store, tenant, siteId);
    return calculateRoi({
      tenantId: tenant,
      siteId,
      periodStart: "2026-07-01T00:00:00.000Z",
      periodEnd: "2026-08-01T00:00:00.000Z",
      currency: "SEK",
      actualEnergyCostMinor: 1_580_000,
      shadowEnergyCostMinor: 1_392_000,
      actualPeakKw: 438,
      shadowPeakKw: 382,
      peakTariffMinorPerKw: 820,
      avoidedDowntimeMinutes: 43,
      downtimeCostMinorPerMinute: 3_500,
      avoidedBatteryWearKwh: 310,
      batteryReplacementMinorPerKwh: 42,
      baselineVersion: 1,
      tariffVersion: 3,
      measuredCoverage: 0.86,
      assumptions: ["Production volume normalized against the signed baseline."],
    });
  });

  app.post("/api/v1/sites/:siteId/baselines", async (request, reply) => {
    const tenant = tenantId(request);
    const { siteId } = siteParams.parse(request.params);
    requireSite(store, tenant, siteId);
    const baseline = z
      .object({
        name: z.string().min(3),
        periodStart: z.string().datetime({ offset: true }),
        periodEnd: z.string().datetime({ offset: true }),
        method: z.string().min(3),
        assumptions: z.array(z.string()).default([]),
      })
      .parse(request.body);
    return reply
      .code(201)
      .send({ id: randomUUID(), tenantId: tenant, siteId, version: 1, ...baseline });
  });

  app.get("/api/v1/sites/:siteId/savings", async (request) => {
    const tenant = tenantId(request);
    const { siteId } = siteParams.parse(request.params);
    requireSite(store, tenant, siteId);
    return {
      siteId,
      currency: "SEK",
      series: Array.from({ length: 7 }, (_, index) => ({
        date: `2026-07-${String(19 + index).padStart(2, "0")}`,
        measuredMinor: 7_000 + index * 330,
        calculatedMinor: 2_000 + index * 120,
      })),
    };
  });

  app.get("/api/v1/audit", async (request) =>
    store.listForTenant(store.audit, tenantId(request)).slice(0, 100),
  );

  return app;
}
