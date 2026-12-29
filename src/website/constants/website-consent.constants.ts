export const WEBSITE_CONSENT_FORM_TYPES = [
  'contact',
  'newsletter',
  'event_registration',
  'manufacturer_inquiry',
  'account_signup',
] as const;

export type WebsiteConsentFormType = (typeof WEBSITE_CONSENT_FORM_TYPES)[number];

/** Allowed `consentTextVersion` values from the public website. */
export const ALLOWED_CONSENT_TEXT_VERSIONS = ['2026-01'] as const;