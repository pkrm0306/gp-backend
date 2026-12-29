import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { SectorsController } from './sectors.controller';
import { SectorsService } from './sectors.service';
import { Sector, SectorSchema } from './schemas/sector.schema';
import {
  SectorIdCounter,
  SectorIdCounterSchema,
} from './schemas/sector-id-counter.schema';
import { Category, CategorySchema } from '../categories/schemas/category.schema';
import {
  Product,
  ProductSchema,
} from '../product-registration/schemas/product.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Sector.name, schema: SectorSchema },
      { name: SectorIdCounter.name, schema: SectorIdCounterSchema },
      { name: Category.name, schema: CategorySchema },
      { name: Product.name, schema: ProductSchema },
    ]),
  ],
  controllers: [SectorsController],
  providers: [SectorsService],
  exports: [SectorsService],
})
export class SectorsModule {}
