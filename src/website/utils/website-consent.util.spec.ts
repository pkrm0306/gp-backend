import { buildWebsiteConsentAudit } from './website-consent.util';

describe('buildWebsiteConsentAudit', () => {
  const base = {
    consent: true,
    consentFormType: 'contact' as const,
    privacyPolicyUrl: '/privacy-policy',
    consentTextVersion: '2026-01',
    consentedAt: '2026-01-15T10:30:00.000Z',
  };

  it('stores server timestamp as authoritative received time', () => {
    const before = Date.now();
    const audit = buildWebsiteConsentAudit(base);
    const after = Date.now();
    expect(audit.consent).toBe(true);
    expect(audit.consentedAtServer.getTime()).toBeGreaterThanOrEqual(before);
    expect(audit.consentedAtServer.getTime()).toBeLessThanOrEqual(after);
    expect(audit.consentedAtClient?.toISOString()).toBe(
      '2026-01-15T10:30:00.000Z',
    );
  });

  it('captures IP and user-agent from request when present', () => {
    const audit = buildWebsiteConsentAudit(base, {
      headers: {
        'x-forwarded-for': '203.0.113.1, 10.0.0.1',
        'user-agent': 'TestAgent/1.0',
      },
      ip: '127.0.0.1',
      socket: {},
    } as any);
    expect(audit.sourceIp).toBe('203.0.113.1');
    expect(audit.userAgent).toBe('TestAgent/1.0');
  });
});