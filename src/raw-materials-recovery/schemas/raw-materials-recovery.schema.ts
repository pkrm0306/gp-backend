import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import {
  RM_PARTIAL_NUMBER,
  RM_PARTIAL_TEXT,
} from '../../common/raw-materials/raw-materials-schema.props';

export type RawMaterialsRecoveryDocument = RawMaterialsRecovery & Document;

@Schema({ collection: 'raw_materials_recovery', timestamps: false })
export class RawMaterialsRecovery {
  @Prop({ required: true, unique: true })
  rawMaterialsRecoveryId: number;

  @Prop({ required: true })
  urnNo: string;

  @Prop({ type: Types.ObjectId, ref: 'Vendor', required: true })
  vendorId: Types.ObjectId;

  // @Prop({ required: true })
  @Prop(RM_PARTIAL_TEXT)
  unitName: string;

  // @Prop({ required: true })
  @Prop(RM_PARTIAL_NUMBER)
  year: number;

  // @Prop({ required: true })
  @Prop(RM_PARTIAL_NUMBER)
  unit1: number;

  // @Prop({ required: true })
  @Prop(RM_PARTIAL_NUMBER)
  yeardata1: number;

  // @Prop({ required: true })
  @Prop(RM_PARTIAL_NUMBER)
  unit2: number;

  // @Prop({ required: true })
  @Prop(RM_PARTIAL_NUMBER)
  yeardata2: number;

  // @Prop({ required: true })
  @Prop(RM_PARTIAL_NUMBER)
  yeardata3: number;

  @Prop({ required: true })
  createdDate: Date;

  @Prop({ required: true })
  updatedDate: Date;
}

export const RawMaterialsRecoverySchema =
  SchemaFactory.createForClass(RawMaterialsRecovery);

// Performance: reads filter by { urnNo, vendorId } on every URN tab load.
// See QUERY_API_OPTIMIZATION_AUDIT.md (F2).
RawMaterialsRecoverySchema.index({ urnNo: 1, vendorId: 1 });
