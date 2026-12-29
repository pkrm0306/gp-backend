import type { Request } from 'express';
import type { WebsiteConsentFormType } from '../constants/website-consent.constants';
import type { WebsiteConsentAudit } from '../schemas/website-consent-audit.schema';

export type WebsiteConsentBodyFields = {
  consent: boolean;
  consentFormType: WebsiteConsentFormType;
  privacyPolicyUrl: string;
  consentTextVersion: string;
  consentedAt: string;
};

function clientIp(req: Request): string | undefined {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    return xff.split(',')[0].trim();
  }
  if (Array.isArray(xff) && xff[0]) {
    return String(xff[0]).split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress;
}

function truncateUserAgent(ua: string | undefined, max = 256): string {
  if (!ua) return '';
  return ua.length <= max ? ua : ua.slice(0, max);
}

export function buildWebsiteConsentAudit(
  dto: WebsiteConsentBodyFields,
  req?: Request,
): WebsiteConsentAudit {
  const consentedAtServer = new Date();
  let consentedAtClient: Date | null = null;
  const clientRaw = String(dto.consentedAt ?? '').trim();
  if (clientRaw) {
    const parsed = new Date(clientRaw);
    if (!Number.isNaN(parsed.getTime())) {
      consentedAtClient = parsed;
    }
  }

  const sourceIp = req ? clientIp(req) : undefined;
  const userAgent = req
    ? truncateUserAgent(req.headers['user-agent'] as string | undefined)
    : '';

  return {
    consent: true,
    consentFormType: dto.consentFormType,
    privacyPolicyUrl: String(dto.privacyPolicyUrl ?? '').trim(),
    consentTextVersion: String(dto.consentTextVersion ?? '').trim(),
    consentedAtClient,
    consentedAtServer,
    sourceIp: sourceIp ?? '',
    userAgent,
  };
}