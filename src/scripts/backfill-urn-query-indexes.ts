/**
 * Add the F1/F2 query indexes without syncing or dropping unrelated indexes.
 *
 * Usage:
 *   pnpm run migrate:urn-query-indexes                 # dry run (default)
 *   $env:DRY_RUN = "false"; pnpm run migrate:urn-query-indexes
 *
 * The migration uses a minimal Nest context with Mongoose auto-indexing
 * disabled, so dry runs do not create indexes during application startup.
 */
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { getConnectionToken, MongooseModule } from '@nestjs/mongoose';
import { Connection } from 'mongoose';

type IndexKey = Record<string, 1 | -1>;

interface IndexDefinition {
  key: IndexKey;
}

interface IndexTarget {
  collection: string;
  indexes: IndexDefinition[];
}

const urnVendorIndex: IndexDefinition = {
  key: { urnNo: 1, vendorId: 1 },
};

const rawMaterialCollections = [
  'raw_materials_additives',
  'raw_materials_recycled_content',
  'raw_materials_recovery',
  'raw_materials_rapidly_renewable_materials',
  'raw_materials_optimization_of_raw_mix',
  'raw_materials_regional_materials',
  'raw_materials_utilization',
  'raw_materials_utilization_manufacturing_units',
  'raw_materials_utilization_rmc',
  'raw_materials_green_supply',
  'raw_materials_hazardous',
  'raw_materials_hazardous_products',
  'raw_materials_reduce_environmental',
  'raw_materials_elimination_of_formaldehyde',
  'raw_materials_elimination_of_prohibited_flame',
  'raw_materials_elimination_of_prohibited_flame_solvents',
  'raw_materials_elimination_of_prohibited_flame_solvents_products',
];

const targets: IndexTarget[] = [
  {
    collection: 'all_product_documents',
    indexes: [
      { key: { urnNo: 1, documentForm: 1, isDeleted: 1 } },
      { key: { urnNo: 1, vendorId: 1, documentForm: 1, isDeleted: 1 } },
    ],
  },
  ...rawMaterialCollections.map((collection) => ({
    collection,
    indexes: [urnVendorIndex],
  })),
  {
    collection: 'process_mp_manufacturing_units',
    indexes: [urnVendorIndex, { key: { urnNo: 1, unitName: 1 } }],
  },
  {
    collection: 'process_wm_manufacturing_units',
    indexes: [urnVendorIndex, { key: { urnNo: 1, unitName: 1 } }],
  },
];

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '.env.local'],
    }),
    MongooseModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => {
        const uri = configService.get<string>('MONGODB_URI');
        if (!uri) {
          throw new Error(
            'MONGODB_URI must be configured to run this migration',
          );
        }

        const isProd =
          String(configService.get<string>('NODE_ENV') || '')
            .trim()
            .toLowerCase() === 'production';
        const poolRaw = configService.get<string>('MONGO_MAX_POOL_SIZE');
        const maxPoolSize = Math.max(
          1,
          parseInt(poolRaw || (isProd ? '5' : '10'), 10) || (isProd ? 5 : 10),
        );

        return {
          uri,
          maxPoolSize,
          minPoolSize: 0,
          maxIdleTimeMS: 30_000,
          serverSelectionTimeoutMS: 10_000,
          autoIndex: false,
          autoCreate: false,
        };
      },
      inject: [ConfigService],
    }),
  ],
})
class UrnIndexMigrationModule {}

function getIndexName(key: IndexKey): string {
  return Object.entries(key)
    .map(([field, direction]) => `${field}_${direction}`)
    .join('_');
}

function hasSameKey(existingKey: object, expectedKey: IndexKey): boolean {
  const existingEntries = Object.entries(existingKey);
  const expectedEntries = Object.entries(expectedKey);

  return (
    existingEntries.length === expectedEntries.length &&
    expectedEntries.every(
      ([field, direction], index) =>
        existingEntries[index]?.[0] === field &&
        existingEntries[index]?.[1] === direction,
    )
  );
}

function isNamespaceNotFound(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 26
  );
}

async function run(): Promise<void> {
  const dryRunValue = process.env.DRY_RUN?.trim().toLowerCase();
  if (dryRunValue && dryRunValue !== 'true' && dryRunValue !== 'false') {
    throw new Error('DRY_RUN must be either "true" or "false"');
  }
  const dryRun = dryRunValue !== 'false';
  const app = await NestFactory.createApplicationContext(
    UrnIndexMigrationModule,
    { logger: ['error', 'warn', 'log'] },
  );

  try {
    const connection = app.get<Connection>(getConnectionToken());
    const db = connection.db;
    if (!db) {
      throw new Error('MongoDB connection is not ready');
    }

    let presentCount = 0;
    let createdCount = 0;
    let missingCount = 0;

    console.log(
      `URN query indexes (dryRun=${dryRun}) — ${targets.length} collections`,
    );

    for (const target of targets) {
      const collection = db.collection(target.collection);
      let existingIndexes: Array<{ name?: string; key: object }> = [];
      try {
        existingIndexes = await collection.listIndexes().toArray();
      } catch (error) {
        if (!isNamespaceNotFound(error)) {
          throw error;
        }
      }

      for (const index of target.indexes) {
        const name = getIndexName(index.key);
        const existing = existingIndexes.find((candidate) =>
          hasSameKey(candidate.key, index.key),
        );
        if (existing) {
          presentCount += 1;
          console.log(
            `[present] ${target.collection}: ${existing.name ?? name}`,
          );
          continue;
        }

        if (dryRun) {
          missingCount += 1;
          console.log(`[dry-run] would create ${target.collection}: ${name}`);
          continue;
        }

        await collection.createIndex(index.key, { name });
        createdCount += 1;
        console.log(`[created] ${target.collection}: ${name}`);
      }
    }

    console.log(
      JSON.stringify(
        { dryRun, presentCount, missingCount, createdCount },
        null,
        2,
      ),
    );
    if (dryRun && missingCount === 0) {
      console.log('All target indexes are present; no changes are needed.');
    }
  } finally {
    await app.close();
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
