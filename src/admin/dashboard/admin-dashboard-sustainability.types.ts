import type {
  SustainabilityAbsoluteUnit,
  SustainabilityContributionKey,
} from '../utils/admin-dashboard-sustainability.util';

export interface SustainabilityContributionItem {
  key: SustainabilityContributionKey;
  label: string;
  order: number;
  percent: number;
  color: string;
  sampleCount: number;
  /** Absolute impact when source absolute fields exist; null when not computable. */
  absoluteValue: number | null;
  absoluteUnit: SustainabilityAbsoluteUnit | null;
  /** Pre-formatted absolute label for UI, e.g. "12.4 GWh". */
  absoluteLabel: string | null;
}

export interface AdminDashboardSustainabilityContributions {
  title: string;
  subtitle: string;
  unit: 'percent';
  totals: {
    certifiedUrns: number;
    certifiedProducts: number;
  };
  items: SustainabilityContributionItem[];
  /**
   * Data gaps for absolute units not stored in DB.
   * - co2EmissionsReduction MT: no CO₂e tonne fields on manufacturing forms
   *   (percent still shown from renewable-utilization proxy score)
   */
  missingAbsoluteSources?: string[];
}
