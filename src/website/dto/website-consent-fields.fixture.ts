/** Shared valid consent block for website form DTO unit tests. */
export function validWebsiteConsentBlock(
  consentFormType:
    | 'contact'
    | 'newsletter'
    | 'event_registration'
    | 'manufacturer_inquiry',
) {
  return {
    consent: true,
    consentFormType,
    privacyPolicyUrl: '/privacy-policy',
    consentTextVersion: '2026-01',
    consentedAt: '2026-01-15T10:30:00.000Z',
  };
}