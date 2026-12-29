import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  Equals,
  IsBoolean,
  IsDefined,
  IsIn,
  IsISO8601,
  IsNotEmpty,
  IsString,
} from 'class-validator';
import {
  ALLOWED_CONSENT_TEXT_VERSIONS,
  WebsiteConsentFormType,
} from '../constants/website-consent.constants';

function composePropertyDecorators(
  ...decorators: PropertyDecorator[]
): PropertyDecorator {
  return (target, propertyKey) => {
    for (const decorator of decorators) {
      decorator(target, propertyKey);
    }
  };
}

export function toConsentBoolean(value: unknown): boolean | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value === 1;
  const normalized = String(value).trim().toLowerCase();
  if (['true', '1', 'yes', 'on'].includes(normalized)) return true;
  if (['false', '0', 'no', 'off'].includes(normalized)) return false;
  return undefined;
}

export const WebsiteConsentRequired = () =>
  composePropertyDecorators(
    ApiProperty({
      example: true,
      description: 'Must be true to submit the form',
    }),
    Transform(({ value }) => toConsentBoolean(value)),
    IsDefined({ message: 'Consent is required.' }),
    IsBoolean({ message: 'Consent is required.' }),
    Equals(true, { message: 'Consent is required.' }),
  );

export const WebsiteConsentFormTypeField = (
  expected: WebsiteConsentFormType,
) =>
  composePropertyDecorators(
    ApiProperty({ example: expected, enum: [expected] }),
    IsString(),
    IsNotEmpty(),
    Equals(expected, {
      message: `consentFormType must be "${expected}"`,
    }),
  );

export const WebsitePrivacyPolicyUrlField = () =>
  composePropertyDecorators(
    ApiProperty({
      example: '/privacy-policy',
      description: 'Privacy policy URL shown when consent was given',
    }),
    IsString(),
    IsNotEmpty(),
    Transform(({ value }) => String(value ?? '').trim()),
  );

export const WebsiteConsentTextVersionField = () =>
  composePropertyDecorators(
    ApiProperty({
      example: '2026-01',
      description: 'Version of checkbox wording / policy reference',
    }),
    IsString(),
    IsNotEmpty(),
    Transform(({ value }) => String(value ?? '').trim()),
    IsIn([...ALLOWED_CONSENT_TEXT_VERSIONS], {
      message: 'consentTextVersion is not accepted',
    }),
  );

export const WebsiteConsentedAtField = () =>
  composePropertyDecorators(
    ApiProperty({
      example: '2026-01-15T10:30:00.000Z',
      description: 'ISO-8601 datetime from the client when consent was given',
    }),
    IsString(),
    IsNotEmpty(),
    Transform(({ value }) => String(value ?? '').trim()),
    IsISO8601({}, { message: 'consentedAt must be a valid ISO-8601 datetime' }),
  );