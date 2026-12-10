import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { RM_PARTIAL_TEXT } from '../../common/raw-materials/raw-materials-schema.props';

export type RawMaterialsEliminationOfFormaldehydeDocument =
  RawMaterialsEliminationOfFormaldehyde & Document;

@Schema({
  collection: 'raw_materials_elimination_of_formaldehyde',
  timestamps: false,
})
export class RawMaterialsEliminationOfFormaldehyde {
  @Prop({ required: true, unique: true })
  rawMaterialsEliminationOfFormaldehydeId: number;

  @Prop({ required: true })
  urnNo: string;

  @Prop({ type: Types.ObjectId, ref: 'Vendor', required: true })
  vendorId: Types.ObjectId;

  // @Prop({ required: true })
  @Prop(RM_PARTIAL_TEXT)
  productsName: string;

  // @Prop({ required: true })
  @Prop(RM_PARTIAL_TEXT)
  productsTestReport: string;

  @Prop({ required: true })
  createdDate: Date;

  @Prop({ required: true })
  updatedDate: Date;
}

export const RawMaterialsEliminationOfFormaldehydeSchema =
  SchemaFactory.createForClass(RawMaterialsEliminationOfFormaldehyde);

// Performance: reads filter by { urnNo, vendorId } on every URN tab load.
// See QUERY_API_OPTIMIZATION_AUDIT.md (F2).
RawMaterialsEliminationOfFormaldehydeSchema.index({ urnNo: 1, vendorId: 1 });
