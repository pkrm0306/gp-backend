import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import {
  VendorContactSlot,
  VendorContactSlotSchema,
} from './vendor-contact-slot.schema';

export type ManufacturerDocument = Manufacturer & Document;

@Schema({ timestamps: true })
export class Manufacturer {
  @Prop({ required: true })
  manufacturerName: string;

  /**
   * Unique public URL slug (kebab-case) for website manufacturer tree.
   * Backfilled via migrate script / onModuleInit; sparse unique until all rows have values.
   */
  @Prop({ lowercase: true, trim: true })
  slug?: string;

  /** When true, name changes do not regenerate `slug`. */
  @Prop({ default: false })
  slugLocked?: boolean;

  @Prop({ required: false, unique: true, sparse: true, default: undefined })
  gpInternalId?: string;

  @Prop({ required: false, default: undefined })
  manufacturerInitial?: string;

  @Prop({ default: 0 })
  manufacturerStatus: number;

  /**
   * After self-registration, false until the vendor completes email OTP.
   * Admin **unverified** listings exclude `false` so pending-OTP rows stay hidden.
   * Omitted on legacy rows (treated as eligible for the unverified list).
   */
  @Prop()
  vendorPortalEmailVerified?: boolean;

  @Prop({ required: true })
  vendor_name: string;

  @Prop({ required: true, unique: true })
  vendor_email: string;

  @Prop({ required: true })
  vendor_phone: string;

  @Prop()
  vendor_website?: string;

  @Prop()
  vendor_facebook?: string;

  @Prop()
  vendor_youtube?: string;

  @Prop()
  vendor_twitter?: string;

  @Prop()
  vendor_linkedin?: string;

  @Prop()
  vendor_whatsapp?: string;

  /**
   * When false, hide this URL on public website product pages.
   * Omitted / undefined = visible (default on).
   */
  @Prop({ default: true })
  showWebsiteOnWebsite?: boolean;

  @Prop({ default: true })
  showFacebookOnWebsite?: boolean;

  @Prop({ default: true })
  showYoutubeOnWebsite?: boolean;

  @Prop({ default: true })
  showTwitterOnWebsite?: boolean;

  @Prop({ default: true })
  showLinkedinOnWebsite?: boolean;

  @Prop()
  vendor_designation?: string;

  @Prop()
  vendor_gst?: string;

  /** PAN card id (10 chars, e.g. ABCDE1234F). Separate from document URL in vendorPanDocument. */
  @Prop()
  vendorPan?: string;

  /** GST certificate / document (PDF), stored as public URL path under /uploads/... */
  @Prop()
  vendorGstPdf?: string;

  @Prop({ default: 0 })
  vendor_status: number;

  /**
   * When false, hide this manufacturer’s products from public ecolabelled product APIs.
   * Does **not** remove the manufacturer from public manufacturer listings.
   * Default true (auto ON when the manufacturer has certified products).
   */
  @Prop({ default: true })
  ecolabelProductsVisible?: boolean;

  /**
   * When true, an admin manually set {@link ecolabelProductsVisible}; auto rules
   * must not flip the flag back.
   */
  @Prop({ default: false })
  ecolabelProductsVisibilityOverriddenByAdmin?: boolean;

  /**
   * Admin remark captured when a verified manufacturer is set inactive (vendor_status = 0).
   * Overwritten on each deactivation; not required for activation.
   */
  @Prop({ trim: true })
  deactivationRemark?: string;

  /**
   * Soft account deletion (DPDP). When set, portal access is blocked, products are hidden
   * from the public website, and login email/phone are released for re-registration.
   */
  @Prop()
  accountDeletedAt?: Date;

  /** Original login email preserved after soft deletion freed `vendor_email`. */
  @Prop()
  deletedVendorEmail?: string;

  /** Original login phone preserved after soft deletion freed `vendor_phone`. */
  @Prop()
  deletedVendorPhone?: string;

  /** Headcount / scale band collected at vendor self-registration (e.g. "1-10", "11-50"). */
  @Prop()
  companySize?: string;

  @Prop()
  manufacturerImage?: string;

  @Prop()
  meta_title?: string;

  @Prop()
  meta_description?: string;

  /** Synced from manufacturerImage on write. */
  @Prop()
  meta_image?: string;

  @Prop({ type: [String], default: undefined })
  meta_keywords?: string[];

  /** Company logo image URL path (e.g. /uploads/manufacturers/...). */
  @Prop()
  companyLogo?: string;

  /** PAN card document scan, public URL path (separate from PAN id in vendorPan). */
  @Prop()
  vendorPanDocument?: string;

  @Prop({ type: VendorContactSlotSchema })
  technicalContact?: VendorContactSlot;

  @Prop({ type: VendorContactSlotSchema })
  marketingContact?: VendorContactSlot;

  createdAt?: Date;
  updatedAt?: Date;
}

export const ManufacturerSchema = SchemaFactory.createForClass(Manufacturer);

ManufacturerSchema.index({ slug: 1 }, { unique: true, sparse: true });

/** Admin dashboard vendor activity / pending approval aggregations */
ManufacturerSchema.index({ manufacturerStatus: 1, vendor_status: 1, createdAt: -1 });
ManufacturerSchema.index({ createdAt: -1 });
