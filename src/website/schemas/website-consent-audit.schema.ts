import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ _id: false })
export class WebsiteConsentAudit {
  @Prop({ required: true, type: Boolean })
  consent: boolean;

  @Prop({ required: true, trim: true, index: true })
  consentFormType: string;

  @Prop({ required: true, trim: true })
  privacyPolicyUrl: string;

  @Prop({ required: true, trim: true })
  consentTextVersion: string;

  @Prop({ type: Date, default: null })
  consentedAtClient?: Date | null;

  @Prop({ required: true, type: Date })
  consentedAtServer: Date;

  @Prop({ required: false, trim: true, default: '' })
  sourceIp?: string;

  @Prop({ required: false, trim: true, maxlength: 256, default: '' })
  userAgent?: string;
}

export const WebsiteConsentAuditSchema =
  SchemaFactory.createForClass(WebsiteConsentAudit);