import {
  computeTotalEnergyRow14Kcal,
  energyConsumptionRow16Percent,
  renewableOffsiteRow2Kcal,
  renewableOnsiteRow6Kcal,
  waterConsumptionRow4Percent,
} from '../../process-mp-manufacturing-units/utils/mp-manufacturing-weighted-totals.util';
import {
  roundFixed,
  ENERGY_CONSUMPTION_RATIO_DECIMALS,
} from '../../process-mp-manufacturing-units/utils/mp-energy-consumption-calculations.util';

export type SustainabilityContributionKey =
  | 'energySaved'
  | 'waterSaved'
  | 'wasteReduction'
  | 'co2EmissionsReduction'
  | 'renewableEnergy';

export type SustainabilityAbsoluteUnit = 'GWh' | 'billion_liters' | 'MT';

/**
 * Dashboard impact categories.
 * Absolute fields:
 * - Energy/Renewable GWh: process_mp_manufacturing_units energy kCal totals (÷ 2750 → kWh → GWh)
 * - Water billion liters: wcdWaterYear* × production delta, unit-normalized to liters
 * - Waste MT: process_wm_manufacturing_units hazardous/non-hazardous quantity deltas (Kgs/Tons → MT)
 * - CO₂e MT: no schema field → absoluteValue stays null (percent uses renewable-utilization score)
 */
export const SUSTAINABILITY_CONTRIBUTION_DEFS: ReadonlyArray<{
  key: SustainabilityContributionKey;
  label: string;
  order: number;
  color: string;
  absoluteUnit: SustainabilityAbsoluteUnit | null;
}> = [
  {
    key: 'energySaved',
    label: 'Energy Savings',
    order: 1,
    color: '#22C55E',
    absoluteUnit: 'GWh',
  },
  {
    key: 'waterSaved',
    label: 'Water Savings',
    order: 2,
    color: '#3B82F6',
    absoluteUnit: 'billion_liters',
  },
  {
    key: 'wasteReduction',
    label: 'Waste Reduction',
    order: 3,
    color: '#8B5CF6',
    absoluteUnit: 'MT',
  },
  {
    key: 'co2EmissionsReduction',
    label: 'CO₂ Equivalent Emissions Reduction',
    order: 4,
    color: '#4ADE80',
    absoluteUnit: 'MT',
  },
  {
    key: 'renewableEnergy',
    label: 'Renewable Energy',
    order: 5,
    color: '#F59E0B',
    absoluteUnit: 'GWh',
  },
];

/** Codebase electric→kCal factor (see electricToKcal in manufacturing utils). */
export const KCAL_PER_KWH = 2750;

export function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, value));
}

export function roundContributionPercent(value: number): number {
  return Math.round(clampPercent(value));
}

/** Average of positive numeric samples; returns 0 when empty. */
export function averagePositivePercent(samples: number[]): number {
  const valid = samples
    .map((v) => Number(v))
    .filter((v) => Number.isFinite(v) && v > 0);
  if (!valid.length) return 0;
  const total = valid.reduce((sum, v) => sum + v, 0);
  return roundContributionPercent(total / valid.length);
}

export function maxRecycledPercentFromRmcRow(
  row: Record<string, unknown>,
): number | null {
  const keys = [
    'percentYear1Recycled',
    'percentYear2Recycled',
    'percentYear3Recycled',
    'percentYear4Recycled',
    'percentYear1SubsititutionRecycled',
    'percentYear2SubsititutionRecycled',
    'percentYear3SubsititutionRecycled',
    'percentYear4SubsititutionRecycled',
  ];
  const values = keys
    .map((key) => Number(row[key]))
    .filter((v) => Number.isFinite(v) && v > 0);
  if (!values.length) return null;
  return Math.max(...values);
}

export function renewableCarbonScore(row: Record<string, unknown>): number | null {
  if (row.renewableEnergyUtilization === 'yes') {
    return 100;
  }

  const renewableFields = [
    row.reSolarPhotovoltaic,
    row.reWind,
    row.reBiomass,
    row.reSolarThermal,
    row.reOthers,
    row.offsiteRenewablePower,
  ]
    .map((v) => Number(v))
    .filter((v) => Number.isFinite(v) && v > 0);

  if (!renewableFields.length) return null;
  const total = renewableFields.reduce((sum, v) => sum + v, 0);
  return clampPercent(Math.min(100, total));
}

function yearNumber(unit: Record<string, unknown>, key: string): number {
  const raw = unit[key];
  const n = typeof raw === 'number' ? raw : Number(String(raw ?? '').trim());
  return Number.isFinite(n) ? n : 0;
}

function specificRatio(numerator: number, denominator: number): number | null {
  if (!denominator || !Number.isFinite(numerator)) return null;
  return roundFixed(numerator / denominator, ENERGY_CONSUMPTION_RATIO_DECIMALS);
}

/** kCal → GWh using the same 2750 kCal/kWh factor as manufacturing tables. */
export function kcalToGwh(kcal: number): number {
  if (!Number.isFinite(kcal) || kcal <= 0) return 0;
  return kcal / KCAL_PER_KWH / 1_000_000;
}

/** Normalize water quantity to liters (forms default to Liters). */
export function waterQuantityToLiters(
  quantity: number,
  unitRaw: unknown,
): number {
  if (!Number.isFinite(quantity) || quantity <= 0) return 0;
  const unit = String(unitRaw ?? 'Liters').trim().toLowerCase();
  if (!unit || unit === 'liters' || unit === 'liter' || unit === 'l') {
    return quantity;
  }
  if (unit === 'ml' || unit === 'milliliters') return quantity / 1000;
  if (
    unit === 'm3' ||
    unit === 'm³' ||
    unit === 'cum' ||
    unit === 'kl' ||
    unit === 'kiloliters' ||
    unit === 'kilolitre' ||
    unit === 'kilolitre(s)'
  ) {
    return quantity * 1000;
  }
  return quantity;
}

export function litersToBillionLiters(liters: number): number {
  if (!Number.isFinite(liters) || liters <= 0) return 0;
  return liters / 1_000_000_000;
}

/**
 * Absolute energy saved (kCal) for one manufacturing unit:
 * (SEC_base − SEC_y3) × production_y3, where SEC = total energy / production.
 */
export function energySavedKcalForUnit(unit: Record<string, unknown>): number {
  const sec1 = specificRatio(
    computeTotalEnergyRow14Kcal(unit, 1),
    yearNumber(unit, 'ecdProductionYear1'),
  );
  const sec2 = specificRatio(
    computeTotalEnergyRow14Kcal(unit, 2),
    yearNumber(unit, 'ecdProductionYear2'),
  );
  const sec3 = specificRatio(
    computeTotalEnergyRow14Kcal(unit, 3),
    yearNumber(unit, 'ecdProductionYear3'),
  );
  const prod3 = yearNumber(unit, 'ecdProductionYear3');
  if (prod3 <= 0) return 0;

  const base =
    sec1 !== null && sec1 > 0 ? sec1 : sec2 !== null && sec2 > 0 ? sec2 : null;
  if (base === null || sec3 === null || base <= sec3) return 0;
  return (base - sec3) * prod3;
}

/** Absolute water saved (liters) using the same base-vs-reporting SWC approach. */
export function waterSavedLitersForUnit(unit: Record<string, unknown>): number {
  const sw1 = specificRatio(
    yearNumber(unit, 'wcdWaterYear1'),
    yearNumber(unit, 'wcdProductionYear1'),
  );
  const sw2 = specificRatio(
    yearNumber(unit, 'wcdWaterYear2'),
    yearNumber(unit, 'wcdProductionYear2'),
  );
  const sw3 = specificRatio(
    yearNumber(unit, 'wcdWaterYear3'),
    yearNumber(unit, 'wcdProductionYear3'),
  );
  const prod3 = yearNumber(unit, 'wcdProductionYear3');
  if (prod3 <= 0) return 0;

  const base =
    sw1 !== null && sw1 > 0 ? sw1 : sw2 !== null && sw2 > 0 ? sw2 : null;
  if (base === null || sw3 === null || base <= sw3) return 0;

  const savedInNativeUnits = (base - sw3) * prod3;
  return waterQuantityToLiters(savedInNativeUnits, unit.wcdWaterUnit);
}

export function renewableEnergyKcalForUnit(
  unit: Record<string, unknown>,
): number {
  return renewableOnsiteRow6Kcal(unit) + renewableOffsiteRow2Kcal(unit);
}

/** Convert waste quantity (Kgs / Tons) to metric tonnes. Unknown units → 0 (do not invent). */
export function wasteQuantityToMt(quantity: number, unitRaw: unknown): number {
  if (!Number.isFinite(quantity) || quantity <= 0) return 0;
  const unit = String(unitRaw ?? 'Kgs').trim().toLowerCase();
  if (unit === 'kgs' || unit === 'kg' || unit === 'kilograms') {
    return quantity / 1000;
  }
  if (
    unit === 'tons' ||
    unit === 'ton' ||
    unit === 'tonnes' ||
    unit === 'tonne' ||
    unit === 'mt'
  ) {
    return quantity;
  }
  return 0;
}

/**
 * Absolute waste reduced (MT) for one WM unit stream:
 * (SWD_base − SWD_y3) × production_y3, then convert quantity unit → MT.
 */
export function wasteSavedMtForStream(
  unit: Record<string, unknown>,
  qtyKeys: [string, string, string],
  prodKeys: [string, string, string],
  quantityUnitKey: string,
): number {
  const sw1 = specificRatio(
    yearNumber(unit, qtyKeys[0]),
    yearNumber(unit, prodKeys[0]),
  );
  const sw2 = specificRatio(
    yearNumber(unit, qtyKeys[1]),
    yearNumber(unit, prodKeys[1]),
  );
  const sw3 = specificRatio(
    yearNumber(unit, qtyKeys[2]),
    yearNumber(unit, prodKeys[2]),
  );
  const prod3 = yearNumber(unit, prodKeys[2]);
  if (prod3 <= 0) return 0;

  const base =
    sw1 !== null && sw1 > 0 ? sw1 : sw2 !== null && sw2 > 0 ? sw2 : null;
  if (base === null || sw3 === null || base <= sw3) return 0;

  return wasteQuantityToMt((base - sw3) * prod3, unit[quantityUnitKey]);
}

export function wasteSavedMtForUnit(unit: Record<string, unknown>): number {
  const hazardous = wasteSavedMtForStream(
    unit,
    [
      'hazardousWasteQuantityYear1',
      'hazardousWasteQuantityYear2',
      'hazardousWasteQuantityYear3',
    ],
    [
      'hazardousWasteProductionYear1',
      'hazardousWasteProductionYear2',
      'hazardousWasteProductionYear3',
    ],
    'hazardousWasteQuantityUnit',
  );
  // Legacy field name: nonHazardousWasteWater* is waste quantity, not water.
  const nonHazardous = wasteSavedMtForStream(
    unit,
    [
      'nonHazardousWasteWaterYear1',
      'nonHazardousWasteWaterYear2',
      'nonHazardousWasteWaterYear3',
    ],
    [
      'nonHazardousWasteProductionYear1',
      'nonHazardousWasteProductionYear2',
      'nonHazardousWasteProductionYear3',
    ],
    'nonHazardousWasteWaterUnit',
  );
  return hazardous + nonHazardous;
}

/** Prefer persisted bulk reduction % fields from WM units. */
export function wasteReductionPercentsFromUnit(
  unit: Record<string, unknown>,
): number[] {
  const samples: number[] = [];
  for (const key of ['calculateBulkRshwd', 'calculateBulkRsnhwd'] as const) {
    const value = Number(unit[key]);
    if (Number.isFinite(value) && value > 0) samples.push(value);
  }
  return samples;
}

export function formatAbsoluteLabel(
  value: number | null | undefined,
  unit: SustainabilityAbsoluteUnit | null,
): string | null {
  if (value == null || !Number.isFinite(value) || unit == null) return null;
  if (value <= 0) return null;

  if (unit === 'GWh') {
    const digits = value >= 10 ? 1 : value >= 1 ? 2 : 3;
    return `${value.toFixed(digits)} GWh`;
  }
  if (unit === 'billion_liters') {
    const digits = value >= 1 ? 2 : 4;
    return `${value.toFixed(digits)} Billion Liters`;
  }
  // MT
  const digits = value >= 10 ? 1 : 2;
  return `${value.toFixed(digits)} MT`;
}

export type ManufacturingSustainabilityAggregates = {
  energyPercent: number;
  waterPercent: number;
  renewablePercent: number;
  co2Percent: number;
  energySavedGwh: number;
  waterSavedBillionLiters: number;
  renewableEnergyGwh: number;
  energySampleCount: number;
  waterSampleCount: number;
  renewableSampleCount: number;
  co2SampleCount: number;
};

export type WasteSustainabilityAggregates = {
  wastePercent: number;
  wasteSavedMt: number;
  wasteSampleCount: number;
};

/** Aggregate % + absolute impact metrics from MP manufacturing units. */
export function aggregateManufacturingSustainability(
  units: Array<Record<string, unknown>>,
): ManufacturingSustainabilityAggregates {
  const energyPercents: number[] = [];
  const waterPercents: number[] = [];
  const co2Percents: number[] = [];
  let energySavedKcal = 0;
  let waterSavedLiters = 0;
  let renewableKcal = 0;
  let totalEnergyY3Kcal = 0;
  let renewableSampleCount = 0;

  for (const unit of units) {
    const ePct = energyConsumptionRow16Percent(unit);
    if (Number.isFinite(ePct) && ePct > 0) energyPercents.push(ePct);

    const wPct = waterConsumptionRow4Percent(unit);
    if (Number.isFinite(wPct) && wPct > 0) waterPercents.push(wPct);

    const cPct = renewableCarbonScore(unit);
    if (cPct !== null && cPct > 0) co2Percents.push(cPct);

    energySavedKcal += energySavedKcalForUnit(unit);
    waterSavedLiters += waterSavedLitersForUnit(unit);

    const renew = renewableEnergyKcalForUnit(unit);
    if (renew > 0) {
      renewableKcal += renew;
      renewableSampleCount += 1;
    }
    totalEnergyY3Kcal += computeTotalEnergyRow14Kcal(unit, 3);
  }

  return {
    energyPercent: averagePositivePercent(energyPercents),
    waterPercent: averagePositivePercent(waterPercents),
    renewablePercent:
      totalEnergyY3Kcal > 0
        ? roundContributionPercent((renewableKcal / totalEnergyY3Kcal) * 100)
        : 0,
    co2Percent: averagePositivePercent(co2Percents),
    energySavedGwh: kcalToGwh(energySavedKcal),
    waterSavedBillionLiters: litersToBillionLiters(waterSavedLiters),
    renewableEnergyGwh: kcalToGwh(renewableKcal),
    energySampleCount: energyPercents.length,
    waterSampleCount: waterPercents.length,
    renewableSampleCount,
    co2SampleCount: co2Percents.length,
  };
}

/**
 * Aggregate waste reduction from WM manufacturing units.
 * @param fallbackPercentSamples recycled/recovery % when no WM reduction samples exist
 */
export function aggregateWasteSustainability(
  wmUnits: Array<Record<string, unknown>>,
  fallbackPercentSamples: number[] = [],
): WasteSustainabilityAggregates {
  const percentSamples: number[] = [];
  let wasteSavedMt = 0;

  for (const unit of wmUnits) {
    percentSamples.push(...wasteReductionPercentsFromUnit(unit));
    wasteSavedMt += wasteSavedMtForUnit(unit);
  }

  const samples =
    percentSamples.length > 0 ? percentSamples : fallbackPercentSamples;

  return {
    wastePercent: averagePositivePercent(samples),
    wasteSavedMt,
    wasteSampleCount: samples.length,
  };
}
