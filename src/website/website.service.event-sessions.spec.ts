import { BadRequestException } from '@nestjs/common';
import { WebsiteService } from './website.service';
import { validWebsiteConsentBlock } from './dto/website-consent-fields.fixture';

describe('WebsiteService event sessions of interest', () => {
  const recaptchaService = {
    assertRecaptchaToken: jest.fn().mockResolvedValue(undefined),
  };
  const emailService = {
    sendInBackground: jest.fn((fn) => fn()),
    sendEventRegistrationConfirmationEmail: jest
      .fn()
      .mockResolvedValue(undefined),
  };
  const adminSystemNotification = {
    createFeedNotification: jest.fn().mockResolvedValue(undefined),
  };

  const counterModel = {
    findOneAndUpdate: jest.fn().mockReturnValue({
      exec: jest.fn().mockResolvedValue({ seq: 7 }),
    }),
  };

  const savedPayloads: Record<string, unknown>[] = [];

  let eventModel: {
    findOne: jest.Mock;
    find: jest.Mock;
  };
  let eventRegistrationModel: jest.Mock;
  let service: WebsiteService;

  beforeEach(() => {
    jest.clearAllMocks();
    savedPayloads.length = 0;

    eventModel = {
      findOne: jest.fn().mockReturnValue({
        select: jest.fn().mockReturnThis(),
        lean: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(null),
      }),
      find: jest.fn().mockReturnValue({
        select: jest.fn().mockReturnThis(),
        sort: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        lean: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue([
          {
            eventName: 'GreenPro Summit 2026',
            sessionsOfInterestOptions: ['Opening keynote', 'Product showcase', 'Workshop'],
          },
        ]),
      }),
    };

    eventRegistrationModel = jest.fn().mockImplementation((payload) => {
      savedPayloads.push(payload);
      return {
        ...payload,
        save: jest.fn().mockResolvedValue({
          _id: { toString: () => 'reg-1' },
          ...payload,
          createdAt: new Date(),
        }),
      };
    });

    service = new WebsiteService(
      {} as any,
      {} as any,
      eventModel as any,
      eventRegistrationModel as any,
      counterModel as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      emailService as any,
      {} as any,
      adminSystemNotification as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      recaptchaService as any,
    );
  });

  const baseDto = {
    eventSlug: 'greenpro-summit-2026',
    eventTitle: 'GreenPro Summit 2026',
    eventDate: '15 May 2026',
    eventTime: '09:00 AM',
    eventLocation: 'New Delhi',
    fullName: 'Priya Sharma',
    email: 'priya@example.com',
    phone: '+91 98765 43210',
    city: 'Bengaluru',
    organisation: 'Acme',
    attendanceMode: 'in-person' as const,
    participantRole: 'Manufacturer' as const,
    ...validWebsiteConsentBlock('event_registration'),
    sourcePath: '/event/greenpro-summit-2026',
  };

  it('stores canonical sessions when registrant selects valid options', async () => {
    await service.submitEventRegistration({
      ...baseDto,
      sessionsOfInterest: ['opening keynote', 'Workshop'],
    } as any);

    expect(savedPayloads[0]?.sessionsOfInterest).toEqual([
      'Opening keynote',
      'Workshop',
    ]);
  });

  it('rejects unknown session labels with 400', async () => {
    await expect(
      service.submitEventRegistration({
        ...baseDto,
        sessionsOfInterest: ['Unknown session'],
      } as any),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(eventRegistrationModel).not.toHaveBeenCalled();
  });

  it('allows empty sessions when event has no configured options', async () => {
    eventModel.find.mockReturnValue({
      select: jest.fn().mockReturnThis(),
      sort: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      lean: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue([
        {
          eventName: 'GreenPro Summit 2026',
          sessionsOfInterestOptions: [],
        },
      ]),
    });

    await service.submitEventRegistration(baseDto as any);
    expect(savedPayloads[0]?.sessionsOfInterest).toEqual([]);
  });
});