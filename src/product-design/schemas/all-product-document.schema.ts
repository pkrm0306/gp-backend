import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import {
  DOCUMENT_SECTION_KEY_VALUES,
  DocumentSectionKey,
} from '../../common/constants/document-section-key.constants';

export type AllProductDocumentDocument = AllProductDocument & Document;

@Schema({ collection: 'all_product_documents', timestamps: false })
export class AllProductDocument {
  @Prop({ required: true, unique: true })
  productDocumentId: number;

  @Prop({ type: Types.ObjectId, ref: 'Vendor', required: true })
  vendorId: Types.ObjectId;

  @Prop({ required: true })
  urnNo: string;

  @Prop()
  eoiNo?: string;

  @Prop({ required: true, enum: DOCUMENT_SECTION_KEY_VALUES })
  documentForm: DocumentSectionKey;

  @Prop()
  documentFormSubsection?: string; // e.g. 'eco_vision_upload', 'supporting_documents'

  @Prop({ required: true })
  formPrimaryId: number; // productDesignId

  @Prop({ required: true })
  documentName: string; // stored filename

  @Prop({ required: true })
  documentOriginalName: string; // original upload filename

  @Prop({ required: true })
  documentLink: string; // stored path/url

  /** Innovation supporting docs: `tech` | `process` | `social` (optional on other forms). */
  @Prop({ required: false, enum: ['tech', 'process', 'social'] })
  documentTag?: 'tech' | 'process' | 'social';

  @Prop({ required: true })
  createdDate: Date;

  @Prop({ required: true })
  updatedDate: Date;

  @Prop({ default: false })
  isDeleted: boolean;

  /**
   * When true, this file must not appear in document History (vendor-initiated delete).
   * Soft-deletes from upload supersede leave this false so prior versions remain in History.
   */
  @Prop({ default: false })
  historyHidden: boolean;

  @Prop()
  deletedAt?: Date;

  @Prop({ type: Types.ObjectId, ref: 'Vendor' })
  deletedBy?: Types.ObjectId;
}

export const AllProductDocumentSchema =
  SchemaFactory.createForClass(AllProductDocument);

// Performance: this collection is read on every URN tab/document sync and is
// $lookup-joined ~10x in the admin URN-details pipeline. Without these keys
// each read is a collection scan. See QUERY_API_OPTIMIZATION_AUDIT.md (F1).
AllProductDocumentSchema.index({ urnNo: 1, documentForm: 1, isDeleted: 1 });
AllProductDocumentSchema.index({
  urnNo: 1,
  vendorId: 1,
  documentForm: 1,
  isDeleted: 1,
});
