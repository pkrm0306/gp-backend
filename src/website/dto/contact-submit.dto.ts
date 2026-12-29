import { ApiProperty } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsMongoId,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  ValidateIf,
} from 'class-validator';

export const CONTACT_ENQUIRY_TYPES = [
  'New Certification',
  'Certification Renewal',
  'Technical Support',
  'General Inquiry',
] as const;

export type ContactEnquiryType = (typeof CONTACT_ENQUIRY_TYPES)[number];

export class ContactSubmitDto {
  @ApiProperty({ required: false, example: 'John Doe' })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiProperty({ required: false, example: 'you@example.com' })
  @IsOptional()
  @ValidateIf((_, value) => String(value ?? '').trim() !== '')
  @IsEmail()
  email?: string;

  @ApiProperty({
    example: '9876543210',
    description:
      'Phone number as text. Preferred key is `phoneNumber`, but `phone` is also accepted for backward compatibility.',
  })
  @ValidateIf((o) => o.phoneNumber !== undefined || o.phone === undefined)
  @IsOptional()
  @IsString()
  @Matches(/^[0-9+\-\s()]+$/, {
    message: 'phoneNumber contains invalid characters',
  })
  phoneNumber?: string;

  @ApiProperty({
    required: false,
    example: '9876543210',
    description:
      'Alias for `phoneNumber` (accepted so older frontends sending `phone` do not fail validation).',
  })
  @ValidateIf((o) => o.phone !== undefined || o.phoneNumber === undefined)
  @IsOptional()
  @IsString()
  @Matches(/^[0-9+\-\s()]+$/, {
    message: 'phone contains invalid characters',
  })
  phone?: string;

  @ApiProperty({ example: '6998547b14999ba875c7d70c' })
  @IsNotEmpty({ message: 'countryId is required' })
  @IsMongoId({ message: 'countryId is invalid' })
  countryId: string;

  @ApiProperty({ example: '6998559514999ba875c7dea8' })
  @IsNotEmpty({ message: 'stateId is required' })
  @IsMongoId({ message: 'stateId is invalid' })
  stateId: string;

  @ApiProperty({
    example: 'New Certification',
    enum: CONTACT_ENQUIRY_TYPES,
  })
  @IsNotEmpty({ message: 'enquiryType is required' })
  @IsIn([...CONTACT_ENQUIRY_TYPES], {
    message:
      'enquiryType must be one of: New Certification, Certification Renewal, Technical Support, General Inquiry',
  })
  enquiryType: ContactEnquiryType;

  @ApiProperty({ required: false, example: 'Subject of your query' })
  @IsOptional()
  @IsString()
  subject?: string;

  @ApiProperty({ required: false, example: 'Your message...' })
  @IsOptional()
  @IsString()
  message?: string;

  @ApiProperty({
    description: 'Google reCAPTCHA v2 response token from the website widget.',
    example: '03AFcWeA...',
  })
  @IsOptional()
  @IsString()
  recaptchaToken?: string;

  @ApiProperty({
    required: false,
    description: 'Legacy alias of `recaptchaToken`.',
  })
  @IsOptional()
  @IsString()
  captchaToken?: string;

  /** Existing website consent audit fields. Whitelisted so submit is not rejected. */
  @IsOptional()
  @IsBoolean()
  consent?: boolean;

  @IsOptional()
  @IsString()
  consentFormType?: string;

  @IsOptional()
  @IsString()
  privacyPolicyUrl?: string;

  @IsOptional()
  @IsString()
  consentTextVersion?: string;

  @IsOptional()
  @IsString()
  consentedAt?: string;
}
