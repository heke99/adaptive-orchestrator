import type { Charger, Task, Vehicle } from "@adaptive/canonical-model";

export const tenantId = "00000000-0000-4000-8000-000000000001";
export const siteId = "00000000-0000-4000-8000-000000000101";
const now = "2026-07-25T12:00:00.000Z";

export const vehicles: Vehicle[] = Array.from({ length: 20 }, (_, index) => ({
  id: `00000000-0000-4000-8000-${String(201 + index).padStart(12, "0")}`,
  tenantId,
  siteId,
  externalId: `AGV-${String(index + 1).padStart(2, "0")}`,
  name: `AGV ${String(index + 1).padStart(2, "0")}`,
  vehicleType: "agv",
  status:
    index === 16
      ? "faulted"
      : index % 4 === 3
        ? "charging"
        : index % 3 === 0
          ? "busy"
          : "available",
  controllable: index !== 16,
  capabilities: index % 4 === 0 ? ["pallet", "heavy"] : ["pallet"],
  soc: Math.max(0.14, 0.91 - index * 0.031),
  soh: 0.98 - index * 0.003,
  temperatureC: 25 + (index % 7),
  maxChargingPowerKw: 22,
  currentTaskId: index % 3 === 0 ? `WO-${String(index + 1).padStart(4, "0")}` : null,
  nextTaskId: `WO-${String(index + 21).padStart(4, "0")}`,
  lastSeenAt: now,
  createdAt: now,
  updatedAt: now,
}));

export const chargers: Charger[] = Array.from({ length: 10 }, (_, index) => ({
  id: `00000000-0000-4000-8000-${String(301 + index).padStart(12, "0")}`,
  tenantId,
  siteId,
  externalId: `CH-${String(index + 1).padStart(2, "0")}`,
  name: `Charger ${String(index + 1).padStart(2, "0")}`,
  status: index === 7 ? "faulted" : index < 5 ? "charging" : "available",
  connectorCount: 1,
  maxPowerKw: 22,
  activePowerKw: index < 5 ? 17.5 : 0,
  connectedVehicleId: index < 5 ? (vehicles[index * 4]?.id ?? null) : null,
  lastSeenAt: now,
  createdAt: now,
  updatedAt: now,
}));

export const tasks: Task[] = Array.from({ length: 120 }, (_, index) => ({
  id: `00000000-0000-4000-8000-${String(1001 + index).padStart(12, "0")}`,
  tenantId,
  siteId,
  externalId: `WO-${String(index + 1).padStart(4, "0")}`,
  title: `Material transfer ${index + 1}`,
  productionLine: index % 2 === 0 ? "Line A" : "Line B",
  status: index < 6 ? "at_risk" : index < 18 ? "assigned" : "queued",
  priority: index < 6 ? 5 : index % 4 === 0 ? 4 : 3,
  deadline: new Date(Date.parse(now) + (20 + index * 4) * 60_000).toISOString(),
  durationMinutes: 10 + (index % 4) * 5,
  estimatedEnergyKwh: 0.7 + (index % 5) * 0.2,
  requiredCapabilities: index % 11 === 0 ? ["pallet", "heavy"] : ["pallet"],
  assignedVehicleId: index < 18 ? (vehicles[index % vehicles.length]?.id ?? null) : null,
  riskScore: index < 6 ? 0.82 - index * 0.03 : Math.max(0.05, 0.4 - index / 500),
  createdAt: now,
  updatedAt: now,
}));

export const energySeries = Array.from({ length: 24 }, (_, hour) => {
  const base = 235 + 34 * Math.sin(hour / 3);
  const charging = hour >= 7 && hour <= 16 ? 86 - (hour % 3) * 7 : 34;
  return {
    hour,
    base: Math.round(base),
    charging,
    actual: Math.round(base + charging),
    optimized: Math.round(base + charging - (hour >= 7 && hour <= 16 ? 30 : 8)),
    limit: 450,
    price: hour >= 8 && hour <= 11 ? 1.8 : 0.82,
  };
});

export const planActions = [
  {
    time: "12:05–12:35",
    asset: "AGV-19",
    action: "Charge at CH-03",
    impact: "+16.5 kWh",
    reason: "Critical Line B task at 13:10; current SoC 35%.",
    tone: "warning" as const,
  },
  {
    time: "12:10–12:25",
    asset: "AGV-02",
    action: "WO-0001 → Line A",
    impact: "On time",
    reason: "Highest-priority capability match with 21-minute margin.",
    tone: "good" as const,
  },
  {
    time: "12:35–13:05",
    asset: "AGV-08",
    action: "Defer charging",
    impact: "−18 kW peak",
    reason: "SoC remains above 42%; shifted outside the tariff peak.",
    tone: "info" as const,
  },
  {
    time: "13:00–13:20",
    asset: "AGV-17",
    action: "Manual review",
    impact: "Faulted",
    reason: "Drive fault blocks assignment; AGV-12 is the proposed substitute.",
    tone: "danger" as const,
  },
];

export const auditEntries = [
  ["12:00:18", "plan.created", "Plan v18", "optimizer@0.1.0"],
  ["11:59:44", "telemetry.vehicle.received", "AGV-17", "edge-lkp-01"],
  ["11:58:12", "command.rejected", "CH-08", "Safety Gate: adapter_unhealthy"],
  ["11:54:01", "override.released", "Site LKP-01", "shift.leader@example.se"],
  ["11:48:29", "savings.calculated", "July baseline v1", "roi-service"],
];
