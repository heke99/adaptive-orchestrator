import { Decimal } from "decimal.js";
import type { CurrencyCode, RoiSummary } from "@adaptive/canonical-model";

export interface RoiInput {
  tenantId: string;
  siteId: string;
  periodStart: string;
  periodEnd: string;
  currency: CurrencyCode;
  actualEnergyCostMinor: number;
  shadowEnergyCostMinor: number;
  actualPeakKw: number;
  shadowPeakKw: number;
  peakTariffMinorPerKw: number;
  avoidedDowntimeMinutes: number;
  downtimeCostMinorPerMinute: number;
  avoidedBatteryWearKwh: number;
  batteryReplacementMinorPerKwh: number;
  baselineVersion: number;
  tariffVersion: number;
  measuredCoverage: number;
  assumptions: string[];
}

export function calculateRoi(input: RoiInput): RoiSummary {
  const energy = Decimal.max(
    0,
    new Decimal(input.actualEnergyCostMinor).minus(input.shadowEnergyCostMinor),
  );
  const peakReduction = Decimal.max(0, new Decimal(input.actualPeakKw).minus(input.shadowPeakKw));
  const peak = peakReduction.times(input.peakTariffMinorPerKw);
  const downtime = new Decimal(input.avoidedDowntimeMinutes).times(
    input.downtimeCostMinorPerMinute,
  );
  const degradation = new Decimal(input.avoidedBatteryWearKwh).times(
    input.batteryReplacementMinorPerKwh,
  );
  const total = energy.plus(peak).plus(downtime).plus(degradation);
  const confidence = Decimal.max(0, Decimal.min(1, input.measuredCoverage)).toNumber();

  return {
    tenantId: input.tenantId,
    siteId: input.siteId,
    periodStart: input.periodStart,
    periodEnd: input.periodEnd,
    currency: input.currency,
    actualCostMinor: input.actualEnergyCostMinor,
    shadowCostMinor: input.shadowEnergyCostMinor,
    energySavingsMinor: energy.round().toNumber(),
    peakAvoidanceMinor: peak.round().toNumber(),
    downtimeAvoidanceMinor: downtime.round().toNumber(),
    batteryDegradationSavingMinor: degradation.round().toNumber(),
    totalSavingMinor: total.round().toNumber(),
    peakReductionKw: peakReduction.toDecimalPlaces(3).toNumber(),
    confidence,
    evidence: confidence >= 0.9 ? "measured" : confidence >= 0.6 ? "calculated" : "estimated",
    baselineVersion: input.baselineVersion,
    tariffVersion: input.tariffVersion,
    assumptions: [...input.assumptions],
  };
}
