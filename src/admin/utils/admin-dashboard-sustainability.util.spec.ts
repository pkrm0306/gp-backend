import {
  averagePositivePercent,
  clampPercent,
  formatAbsoluteLabel,
  kcalToGwh,
  maxRecycledPercentFromRmcRow,
  renewableCarbonScore,
  wasteQuantityToMt,
  wasteSavedMtForUnit,
} from './admin-dashboard-sustainability.util';

describe('admin-dashboard-sustainability.util', () => {
  it('averages positive percentages', () => {
    expect(averagePositivePercent([80, 90, -5, 0])).toBe(85);
    expect(averagePositivePercent([])).toBe(0);
  });

  it('clamps percent values', () => {
    expect(clampPercent(120)).toBe(100);
    expect(clampPercent(-10)).toBe(0);
  });

  it('reads max recycled percent from RMC row', () => {
    expect(
      maxRecycledPercentFromRmcRow({
        percentYear1Recycled: 10,
        percentYear3Recycled: 68,
      }),
    ).toBe(68);
  });

  it('scores renewable carbon utilization', () => {
    expect(renewableCarbonScore({ renewableEnergyUtilization: 'yes' })).toBe(100);
    expect(
      renewableCarbonScore({
        reWind: 40,
        offsiteRenewablePower: 30,
      }),
    ).toBe(70);
  });

  it('converts kCal to GWh with 2750 kCal/kWh', () => {
    // 2_750_000_000 kCal = 1_000_000 kWh = 1 GWh
    expect(kcalToGwh(2_750_000_000)).toBeCloseTo(1, 6);
  });

  it('converts waste quantity units to MT', () => {
    expect(wasteQuantityToMt(2000, 'Kgs')).toBe(2);
    expect(wasteQuantityToMt(3, 'Tons')).toBe(3);
    expect(wasteQuantityToMt(5, 'Units')).toBe(0);
  });

  it('computes waste saved MT from specific-disposal reduction', () => {
    const mt = wasteSavedMtForUnit({
      hazardousWasteQuantityYear1: 100,
      hazardousWasteProductionYear1: 10,
      hazardousWasteQuantityYear3: 50,
      hazardousWasteProductionYear3: 10,
      hazardousWasteQuantityUnit: 'Kgs',
      nonHazardousWasteWaterYear1: 0,
      nonHazardousWasteProductionYear1: 0,
      nonHazardousWasteWaterYear3: 0,
      nonHazardousWasteProductionYear3: 0,
      nonHazardousWasteWaterUnit: 'Kgs',
    });
    // (10 − 5) × 10 = 50 Kgs = 0.05 MT
    expect(mt).toBeCloseTo(0.05, 6);
  });

  it('formats absolute labels', () => {
    expect(formatAbsoluteLabel(12.4, 'GWh')).toBe('12.4 GWh');
    expect(formatAbsoluteLabel(0.0123, 'billion_liters')).toBe(
      '0.0123 Billion Liters',
    );
    expect(formatAbsoluteLabel(null, 'MT')).toBeNull();
  });
});
