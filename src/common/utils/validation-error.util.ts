import { ValidationError } from 'class-validator';

export function flattenValidationErrors(
  errors: ValidationError[],
  prefix = '',
): Array<{ field: string; message: string }> {
  const issues: Array<{ field: string; message: string }> = [];
  for (const err of errors) {
    const field = prefix ? `${prefix}.${err.property}` : err.property;
    if (err.constraints) {
      const message =
        Object.values(err.constraints)[0] ?? 'Invalid value';
      issues.push({ field, message });
    }
    if (err.children?.length) {
      issues.push(...flattenValidationErrors(err.children, field));
    }
  }
  return issues;
}

const WEBSITE_CONSENT_FIELD_ORDER = [
  'consent',
  'consentFormType',
  'privacyPolicyUrl',
  'consentTextVersion',
  'consentedAt',
] as const;

export function pickPrimaryValidationIssue(
  issues: Array<{ field: string; message: string }>,
): { field: string; message: string } | undefined {
  if (!issues.length) return undefined;
  for (const field of WEBSITE_CONSENT_FIELD_ORDER) {
    const match = issues.find((i) => i.field === field);
    if (match) return match;
  }
  return issues[0];
}

export function buildValidationFieldErrors(
  issues: Array<{ field: string; message: string }>,
): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of issues) {
    if (!fieldErrors[issue.field]) {
      fieldErrors[issue.field] = issue.message;
    }
  }
  return fieldErrors;
}