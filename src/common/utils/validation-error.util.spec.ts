import {
  pickPrimaryValidationIssue,
  buildValidationFieldErrors,
} from './validation-error.util';

describe('validation-error.util', () => {
  it('prioritizes consent field errors for website forms', () => {
    const issues = [
      { field: 'email', message: 'email must be an email' },
      { field: 'consent', message: 'Consent is required.' },
    ];
    const primary = pickPrimaryValidationIssue(issues);
    expect(primary?.field).toBe('consent');
    expect(primary?.message).toBe('Consent is required.');
    expect(buildValidationFieldErrors(issues)).toEqual({
      email: 'email must be an email',
      consent: 'Consent is required.',
    });
  });

  it('falls back to first error when consent fields are valid', () => {
    const issues = [{ field: 'eventSlug', message: 'eventSlug is required' }];
    expect(pickPrimaryValidationIssue(issues)?.field).toBe('eventSlug');
  });
});