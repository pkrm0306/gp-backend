import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { RedisService } from '../common/redis/redis.service';
import {
  Product,
  ProductDocument,
} from '../product-registration/schemas/product.schema';
import {
  ProcessMpManufacturingUnit,
  ProcessMpManufacturingUnitDocument,
} from '../process-mp-manufacturing-units/schemas/process-mp-manufacturing-unit.schema';
import {
  ProcessWmManufacturingUnit,
  ProcessWmManufacturingUnitDocument,
} from '../process-wm-manufacturing-units/schemas/process-wm-manufacturing-unit.schema';
import {
  RawMaterialsRecycledContent,
  RawMaterialsRecycledContentDocument,
} from '../raw-materials-recycled-content/schemas/raw-materials-recycled-content.schema';
import {
  RawMaterialsRecovery,
  RawMaterialsRecoveryDocument,
} from '../raw-materials-recovery/schemas/raw-materials-recovery.schema';
import {
  RawMaterialsUtilizationRmc,
  RawMaterialsUtilizationRmcDocument,
} from '../raw-materials-utilization-rmc/schemas/raw-materials-utilization-rmc.schema';
import { PRODUCT_STATUS_CERTIFIED } from '../renew/constants/product-status.constants';
import {
  aggregateManufacturingSustainability,
  aggregateWasteSustainability,
  formatAbsoluteLabel,
  maxRecycledPercentFromRmcRow,
  roundContributionPercent,
  SUSTAINABILITY_CONTRIBUTION_DEFS,
  type SustainabilityContributionKey,
} from '../admin/utils/admin-dashboard-sustainability.util';
import type { AdminDashboardSustainabilityContributions } from '../admin/dashboard/admin-dashboard-sustainability.types';
import { vendorActiveProductMatch } from './vendor-dashboard.util';

const MISSING_ABSOLUTE_SOURCES = [
  'co2EmissionsReduction MT: no CO₂e (MT) fields on manufacturing / process forms',
];

export type VendorDashboardSustainabilityContributions =
  AdminDashboardSustainabilityContributions & {
    urnNo: string | null;
  };

/** Cache TTL for expensive dashboard aggregations (seconds). See QUERY_API_OPTIMIZATION_AUDIT.md (F5). */
const CACHE_TTL_SECONDS = 120;

@Injectable()
export class VendorDashboardSustainabilityService {
  private readonly logger = new Logger(
    VendorDashboardSustainabilityService.name,
  );

  constructor(
    @InjectModel(Product.name)
    private readonly productModel: Model<ProductDocument>,
    @InjectModel(ProcessMpManufacturingUnit.name)
    private readonly mpManufacturingUnitModel: Model<ProcessMpManufacturingUnitDocument>,
    @InjectModel(ProcessWmManufacturingUnit.name)
    private readonly wmManufacturingUnitModel: Model<ProcessWmManufacturingUnitDocument>,
    @InjectModel(RawMaterialsRecycledContent.name)
    private readonly recycledContentModel: Model<RawMaterialsRecycledContentDocument>,
    @InjectModel(RawMaterialsRecovery.name)
    private readonly recoveryModel: Model<RawMaterialsRecoveryDocument>,
    @InjectModel(RawMaterialsUtilizationRmc.name)
    private readonly utilizationRmcModel: Model<RawMaterialsUtilizationRmcDocument>,
    private readonly redis: RedisService,
  ) {}

  async getSustainabilityContributions(
    vendorId: Types.ObjectId,
    urnNo?: string,
  ): Promise<VendorDashboardSustainabilityContributions> {
    const scopedUrn = urnNo?.trim() || null;
    const key = this.redis.buildKey(
      'vendor-dashboard',
      'sustainability',
      vendorId.toString(),
      scopedUrn ?? 'all',
    );
    try {
      const hit =
        await this.redis.get<VendorDashboardSustainabilityContributions>(key);
      if (hit != null) return hit;
    } catch (err) {
      this.logger.warn(
        `Cache get failed (sustainability): ${(err as Error).message}`,
      );
    }

    const value = await this.loadSustainabilityContributions(
      vendorId,
      scopedUrn,
    );

    try {
      await this.redis.set(key, value, CACHE_TTL_SECONDS);
    } catch (err) {
      this.logger.warn(
        `Cache set failed (sustainability): ${(err as Error).message}`,
      );
    }

    return value;
  }

  private async loadSustainabilityContributions(
    vendorId: Types.ObjectId,
    scopedUrn: string | null,
  ): Promise<VendorDashboardSustainabilityContributions> {
    const now = new Date();
    const certifiedMatch: Record<string, unknown> = {
      ...vendorActiveProductMatch(vendorId),
      productStatus: PRODUCT_STATUS_CERTIFIED,
      $or: [
        { validtillDate: { $exists: false } },
        { validtillDate: null },
        { validtillDate: { $gte: now } },
      ],
    };
    if (scopedUrn) {
      certifiedMatch.urnNo = scopedUrn;
    }

    const certifiedProducts = await this.productModel
      .find(certifiedMatch)
      .select('urnNo')
      .lean()
      .exec();

    const urnNos = [
      ...new Set(
        certifiedProducts
          .map((p) => String(p.urnNo ?? '').trim())
          .filter(Boolean),
      ),
    ];

    if (!urnNos.length) {
      return this.emptyContributions(0, 0, scopedUrn);
    }

    const urnFilter = { urnNo: { $in: urnNos } };

    const [mpUnits, wmUnits, recycledRows, recoveryRows, utilizationRmcRows] =
      await Promise.all([
        this.mpManufacturingUnitModel.find(urnFilter).lean().exec(),
        this.wmManufacturingUnitModel.find(urnFilter).lean().exec(),
        this.recycledContentModel.find(urnFilter).lean().exec(),
        this.recoveryModel.find(urnFilter).lean().exec(),
        this.utilizationRmcModel.find(urnFilter).lean().exec(),
      ]);

    const manufacturing = aggregateManufacturingSustainability(
      mpUnits as Array<Record<string, unknown>>,
    );

    const wasteFallbackPercents: number[] = [];
    for (const row of recycledRows) {
      const value = Number(row.yeardata3);
      if (Number.isFinite(value) && value > 0) wasteFallbackPercents.push(value);
    }
    for (const row of recoveryRows) {
      const value = Number(row.yeardata3);
      if (Number.isFinite(value) && value > 0) wasteFallbackPercents.push(value);
    }
    for (const row of utilizationRmcRows) {
      const value = maxRecycledPercentFromRmcRow(row as Record<string, unknown>);
      if (value !== null) wasteFallbackPercents.push(value);
    }

    const waste = aggregateWasteSustainability(
      wmUnits as Array<Record<string, unknown>>,
      wasteFallbackPercents,
    );

    const byKey: Record<
      SustainabilityContributionKey,
      {
        percent: number;
        sampleCount: number;
        absoluteValue: number | null;
      }
    > = {
      energySaved: {
        percent: manufacturing.energyPercent,
        sampleCount: manufacturing.energySampleCount,
        absoluteValue:
          manufacturing.energySavedGwh > 0
            ? manufacturing.energySavedGwh
            : null,
      },
      waterSaved: {
        percent: manufacturing.waterPercent,
        sampleCount: manufacturing.waterSampleCount,
        absoluteValue:
          manufacturing.waterSavedBillionLiters > 0
            ? manufacturing.waterSavedBillionLiters
            : null,
      },
      wasteReduction: {
        percent: waste.wastePercent,
        sampleCount: waste.wasteSampleCount,
        absoluteValue: waste.wasteSavedMt > 0 ? waste.wasteSavedMt : null,
      },
      co2EmissionsReduction: {
        percent: manufacturing.co2Percent,
        sampleCount: manufacturing.co2SampleCount,
        absoluteValue: null,
      },
      renewableEnergy: {
        percent: manufacturing.renewablePercent,
        sampleCount: manufacturing.renewableSampleCount,
        absoluteValue:
          manufacturing.renewableEnergyGwh > 0
            ? manufacturing.renewableEnergyGwh
            : null,
      },
    };

    return {
      title: 'Sustainability Contributions',
      subtitle: scopedUrn
        ? `Environmental impact from certified products in ${scopedUrn}`
        : 'Environmental impact from certified products',
      unit: 'percent',
      urnNo: scopedUrn,
      totals: {
        certifiedUrns: urnNos.length,
        certifiedProducts: certifiedProducts.length,
      },
      items: SUSTAINABILITY_CONTRIBUTION_DEFS.map((def) => {
        const metric = byKey[def.key];
        const absoluteValue = metric.absoluteValue;
        return {
          key: def.key,
          label: def.label,
          order: def.order,
          color: def.color,
          percent: roundContributionPercent(metric.percent),
          sampleCount: metric.sampleCount,
          absoluteValue,
          absoluteUnit: def.absoluteUnit,
          absoluteLabel: formatAbsoluteLabel(absoluteValue, def.absoluteUnit),
        };
      }),
      missingAbsoluteSources: MISSING_ABSOLUTE_SOURCES,
    };
  }

  private emptyContributions(
    certifiedUrns: number,
    certifiedProducts: number,
    urnNo: string | null,
  ): VendorDashboardSustainabilityContributions {
    return {
      title: 'Sustainability Contributions',
      subtitle: urnNo
        ? `Environmental impact from certified products in ${urnNo}`
        : 'Environmental impact from certified products',
      unit: 'percent',
      urnNo,
      totals: { certifiedUrns, certifiedProducts },
      items: SUSTAINABILITY_CONTRIBUTION_DEFS.map((def) => ({
        key: def.key,
        label: def.label,
        order: def.order,
        color: def.color,
        percent: 0,
        sampleCount: 0,
        absoluteValue: null,
        absoluteUnit: def.absoluteUnit,
        absoluteLabel: null,
      })),
      missingAbsoluteSources: MISSING_ABSOLUTE_SOURCES,
    };
  }
}
