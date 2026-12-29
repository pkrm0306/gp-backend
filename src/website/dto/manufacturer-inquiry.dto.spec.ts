import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ManufacturerInquiryDto } from './manufacturer-inquiry.dto';
import { validWebsiteConsentBlock } from './website-consent-fields.fixture';

const consent = validWebsiteConsentBlock('manufacturer_inquiry');

const location = {
  countryId: '6998547b14999ba875c7d70c',
  stateId: '6998559514999ba875c7dec7',
  enquiryType: 'General Inquiry',
};

const validBody = {
  manufacturerId: '680c9ccbe5fce6d879ec4aa1',
  name: 'Meghana',
  email: 'rmeghana184@gmail.com',
  countryCode: '+91',
  phoneNumber: '9876543213',
  ...location,
  ...consent,
};

describe('ManufacturerInquiryDto', () => {
  it('accepts name, email, countryCode, and phone without message', async () => {
    const dto = plainToInstance(ManufacturerInquiryDto, {
      manufacturerId: '680c9ccbe5fce6d879ec4aa1',
      name: 'Meghana',
      email: 'rmeghana184@gmail.com',
      countryCode: '+91',
      phoneNumber: '9876543213',
      ...location,
      ...consent,
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('requires countryCode when phone is local digits', async () => {
    const dto = plainToInstance(ManufacturerInquiryDto, {
      manufacturerId: '680c9ccbe5fce6d879ec4aa1',
      name: 'Meghana',
      email: 'rmeghana184@gmail.com',
      phoneNumber: '9876543213',
      ...location,
      ...consent,
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'countryCode')).toBe(true);
  });

  it('accepts captcha fields in body without validating them at DTO layer', async () => {
    const dto = plainToInstance(ManufacturerInquiryDto, {
      manufacturerId: '680c9ccbe5fce6d879ec4aa1',
      name: 'Meghana',
      email: 'rmeghana184@gmail.com',
      countryCode: '+91',
      phoneNumber: '9876543213',
      captchaToken: '03AFcWeA...',
      ...location,
      ...consent,
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('rejects when message is provided but shorter than 5 characters', async () => {
    const dto = plainToInstance(ManufacturerInquiryDto, {
      manufacturerId: '680c9ccbe5fce6d879ec4aa1',
      name: 'Meghana',
      email: 'rmeghana184@gmail.com',
      countryCode: '91',
      phone: '9876543213',
      message: 'hi',
      ...location,
      ...consent,
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'message')).toBe(true);
  });

  it.each(['countryId', 'stateId', 'enquiryType'])(
    'requires %s',
    async (field) => {
      const dto = plainToInstance(ManufacturerInquiryDto, {
        ...validBody,
        [field]: undefined,
      });
      const errors = await validate(dto);
      expect(errors.map((e) => e.property)).toEqual([field]);
    },
  );

  it.each([
    ['countryId', 'India'],
    ['stateId', 'Telangana'],
    ['enquiryType', 'product'],
  ])('rejects invalid %s', async (field, value) => {
    const dto = plainToInstance(ManufacturerInquiryDto, {
      ...validBody,
      [field]: value,
    });
    const errors = await validate(dto);
    expect(errors.map((e) => e.property)).toEqual([field]);
  });
});
