import { describe, expect, it } from "vitest";
import { calculateRoi } from "./index.js";

describe("ROI model", () => {
  it("reproduces savings from versioned inputs without floating point drift", () => {
    const result = calculateRoi({
      tenantId: "tenant",
      siteId: "site",
      periodStart: "2026-07-01T00:00:00.000Z",
      periodEnd: "2026-08-01T00:00:00.000Z",
      currency: "SEK",
      actualEnergyCostMinor: 150_000,
      shadowEnergyCostMinor: 130_000,
      actualPeakKw: 300.1,
      shadowPeakKw: 280,
      peakTariffMinorPerKw: 800,
      avoidedDowntimeMinutes: 20,
      downtimeCostMinorPerMinute: 500,
      avoidedBatteryWearKwh: 50,
      batteryReplacementMinorPerKwh: 30,
      baselineVersion: 2,
      tariffVersion: 4,
      measuredCoverage: 0.94,
      assumptions: ["Shadow plan used the same production orders."],
    });
    expect(result.totalSavingMinor).toBe(47_580);
    expect(result.peakReductionKw).toBe(20.1);
    expect(result.evidence).toBe("measured");
  });

  it("never reports negative savings", () => {
    const result = calculateRoi({
      tenantId: "tenant",
      siteId: "site",
      periodStart: "2026-07-01T00:00:00.000Z",
      periodEnd: "2026-08-01T00:00:00.000Z",
      currency: "SEK",
      actualEnergyCostMinor: 100,
      shadowEnergyCostMinor: 200,
      actualPeakKw: 50,
      shadowPeakKw: 60,
      peakTariffMinorPerKw: 10,
      avoidedDowntimeMinutes: 0,
      downtimeCostMinorPerMinute: 0,
      avoidedBatteryWearKwh: 0,
      batteryReplacementMinorPerKwh: 0,
      baselineVersion: 1,
      tariffVersion: 1,
      measuredCoverage: 0.5,
      assumptions: [],
    });
    expect(result.totalSavingMinor).toBe(0);
  });
});
