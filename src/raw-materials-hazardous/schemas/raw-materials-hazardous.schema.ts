import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type RawMaterialsHazardousDocument = RawMaterialsHazardous & Document;

@Schema({ collection: 'raw_materials_hazardous', timestamps: false })
export class RawMaterialsHazardous {
  @Prop({ required: true, unique: true })
  rawMaterialsHazardousId: number;

  @Prop({ required: true })
  urnNo: string;

  @Prop({ type: Types.ObjectId, ref: 'Vendor', required: true })
  vendorId: Types.ObjectId;

  @Prop({ required: false, default: '' })
  eoiNo?: string;

  @Prop({ required: false, default: '' })
  details?: string;

  @Prop({ required: true })
  createdDate: Date;

  @Prop({ required: true })
  updatedDate: Date;
}

export const RawMaterialsHazardousSchema = SchemaFactory.createForClass(
  RawMaterialsHazardous,
);

// Performance: reads filter by { urnNo, vendorId } on every URN tab load.
// See QUERY_API_OPTIMIZATION_AUDIT.md (F2).
RawMaterialsHazardousSchema.index({ urnNo: 1, vendorId: 1 });
