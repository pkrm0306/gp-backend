import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ContactSubmitDto } from './contact-submit.dto';
import { NewsletterSubscribeDto } from './newsletter-subscribe.dto';
import { ManufacturerInquiryDto } from './manufacturer-inquiry.dto';
import { EventRegistrationSubmitDto } from './event-registration-submit.dto';
import { validWebsiteConsentBlock } from './website-consent-fields.fixture';

describe('Website consent on public form DTOs', () => {
  const consent = validWebsiteConsentBlock('contact');

  it('ContactSubmitDto rejects missing consent', async () => {
    const dto = plainToInstance(ContactSubmitDto, {
      name: 'A',
      email: 'a@example.com',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'consent')).toBe(true);
  });

  it('ContactSubmitDto rejects consent false', async () => {
    const dto = plainToInstance(ContactSubmitDto, {
      ...consent,
      consent: false,
      name: 'A',
      email: 'a@example.com',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'consent')).toBe(true);
  });

  it('ContactSubmitDto rejects wrong consentFormType', async () => {
    const dto = plainToInstance(ContactSubmitDto, {
      ...validWebsiteConsentBlock('newsletter'),
      name: 'A',
      email: 'a@example.com',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'consentFormType')).toBe(true);
  });

  it('NewsletterSubscribeDto accepts valid consent block', async () => {
    const dto = plainToInstance(NewsletterSubscribeDto, {
      email: 'u@example.com',
      ...validWebsiteConsentBlock('newsletter'),
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('ManufacturerInquiryDto accepts valid consent block', async () => {
    const dto = plainToInstance(ManufacturerInquiryDto, {
      manufacturerId: '680c9ccbe5fce6d879ec4aa1',
      name: 'Meghana',
      email: 'rmeghana184@gmail.com',
      countryCode: '+91',
      phoneNumber: '9876543213',
      countryId: '6998547b14999ba875c7d70c',
      stateId: '6998559514999ba875c7dec7',
      enquiryType: 'General Inquiry',
      ...validWebsiteConsentBlock('manufacturer_inquiry'),
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('EventRegistrationSubmitDto rejects wrong consentFormType', async () => {
    const dto = plainToInstance(EventRegistrationSubmitDto, {
      eventSlug: 'greenpro-summit-2026',
      eventTitle: 'GreenPro Summit 2026',
      fullName: 'Priya',
      email: 'priya@example.com',
      phone: '+91 98765 43210',
      city: 'Bengaluru',
      organisation: 'Acme',
      attendanceMode: 'in-person',
      participantRole: 'Manufacturer',
      ...validWebsiteConsentBlock('contact'),
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'consentFormType')).toBe(true);
  });
});