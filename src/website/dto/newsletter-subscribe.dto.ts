import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
} from 'class-validator';
import {
  WebsiteConsentFormTypeField,
  WebsiteConsentRequired,
  WebsiteConsentTextVersionField,
  WebsiteConsentedAtField,
  WebsitePrivacyPolicyUrlField,
} from './website-consent-field.decorators';

function toOptionalBoolean(value: unknown): boolean | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value === 1;
  const normalized = String(value).trim().toLowerCase();
  if (['true', '1', 'yes', 'on'].includes(normalized)) return true;
  if (['false', '0', 'no', 'off'].includes(normalized)) return false;
  return undefined;
}

export class NewsletterSubscribeDto {
  @WebsiteConsentRequired()
  consent: boolean;

  @WebsiteConsentFormTypeField('newsletter')
  consentFormType: 'newsletter';

  @WebsitePrivacyPolicyUrlField()
  privacyPolicyUrl: string;

  @WebsiteConsentTextVersionField()
  consentTextVersion: string;

  @WebsiteConsentedAtField()
  consentedAt: string;

  @ApiProperty({ example: 'user@example.com' })
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @ApiProperty({
    required: false,
    description: 'Checkbox: Green Products',
    example: true,
  })
  @IsOptional()
  @Transform(({ value }) => toOptionalBoolean(value))
  @IsBoolean()
  greenProducts?: boolean;

  @ApiProperty({
    required: false,
    description: 'Checkbox: Events',
    example: false,
  })
  @IsOptional()
  @Transform(({ value }) => toOptionalBoolean(value))
  @IsBoolean()
  events?: boolean;

  @ApiProperty({
    required: false,
    description:
      'Legacy image/text captcha field (ignored). Prefer `recaptchaToken`.',
    example: 'n7cUb',
  })
  @IsOptional()
  @IsString()
  captcha?: string;

  @ApiProperty({
    required: false,
    description:
      'Optional Google reCAPTCHA v2 response token from the website widget. Verified when provided.',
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
}
