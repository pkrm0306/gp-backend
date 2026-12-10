import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type ProcessWmManufacturingUnitDocument = ProcessWmManufacturingUnit &
  Document;

@Schema({ collection: 'process_wm_manufacturing_units', timestamps: false })
export class ProcessWmManufacturingUnit {
  @Prop({ required: true, unique: true })
  processWmManufacturingUnitId: number;

  @Prop({ type: Types.ObjectId, ref: 'Vendor', required: true })
  vendorId: Types.ObjectId;

  @Prop({ required: true })
  urnNo: string;

  @Prop({ required: false, type: Number })
  processWasteManagementId?: number;

  @Prop({ required: false })
  unitName?: string;

  @Prop({ required: false })
  hazardousWasteYear1?: string;

  @Prop({ required: false })
  hazardousWasteYear2?: string;

  @Prop({ required: false })
  hazardousWasteYear3?: string;

  @Prop({ required: false })
  hazardousWasteProductionUnit?: string;

  @Prop({ required: false })
  hazardousWasteQuantityUnit?: string;

  @Prop({ required: false, type: Number })
  hazardousWasteProductionYear1?: number;

  @Prop({ required: false, type: Number })
  hazardousWasteProductionYear2?: number;

  @Prop({ required: false, type: Number })
  hazardousWasteProductionYear3?: number;

  @Prop({ required: false, type: Number })
  hazardousWasteQuantityYear1?: number;

  @Prop({ required: false, type: Number })
  hazardousWasteQuantityYear2?: number;

  @Prop({ required: false, type: Number })
  hazardousWasteQuantityYear3?: number;

  @Prop({ required: false })
  nonHazardousWasteYear1?: string;

  @Prop({ required: false })
  nonHazardousWasteYear2?: string;

  @Prop({ required: false })
  nonHazardousWasteYear3?: string;

  @Prop({ required: false })
  nonHazardousWasteProductionUnit?: string;

  @Prop({ required: false })
  nonHazardousWasteWaterUnit?: string;

  @Prop({ required: false, type: Number })
  nonHazardousWasteProductionYear1?: number;

  @Prop({ required: false, type: Number })
  nonHazardousWasteProductionYear2?: number;

  @Prop({ required: false, type: Number })
  nonHazardousWasteProductionYear3?: number;

  @Prop({ required: false, type: Number })
  nonHazardousWasteWaterYear1?: number;

  @Prop({ required: false, type: Number })
  nonHazardousWasteWaterYear2?: number;

  @Prop({ required: false, type: Number })
  nonHazardousWasteWaterYear3?: number;

  @Prop({ required: false, type: Number })
  calculateBulkRshwd?: number;

  @Prop({ required: false, type: Number })
  calculateBulkRsnhwd?: number;

  @Prop({ required: false })
  calculateBulkRshwdMultipled?: string;

  @Prop({ required: false })
  calculateBulkRsnhwdMultipled?: string;

  @Prop({ required: false })
  wmImplementationDetailsWmUnits?: string;

  @Prop({ required: false })
  createdDate?: Date;

  @Prop({ required: false })
  updatedDate?: Date;
}

export const ProcessWmManufacturingUnitSchema = SchemaFactory.createForClass(
  ProcessWmManufacturingUnit,
);

// Performance: reads filter by { urnNo, vendorId } on every URN tab load;
// plant-merge also queries { urnNo, unitName } (see QUERY_API_OPTIMIZATION_AUDIT.md F2).
ProcessWmManufacturingUnitSchema.index({ urnNo: 1, vendorId: 1 });
ProcessWmManufacturingUnitSchema.index({ urnNo: 1, unitName: 1 });
