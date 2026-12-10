import { BullModule } from '@nestjs/bullmq';
import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { EmailQueueService } from './email-queue/email-queue.service';
import { EMAIL_QUEUE_SERVICE } from './email-queue/email-job.types';
import { buildEmailQueueConnection } from './email-queue/email-queue.connection';
import {
  EMAIL_QUEUE_DEFAULT_PREFIX,
  EMAIL_QUEUE_NAME,
} from './email-queue/email-queue.constants';
import { EmailService } from './services/email.service';

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  const parsed = parseInt(raw || '', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

/**
 * Single shared SMTP EmailService for website, admin, and vendor mail.
 * All modules must import/use this — do not re-provide EmailService locally.
 *
 * Email delivery is queued through BullMQ. The API only produces jobs; the
 * dedicated `queue` Docker service consumes them via EmailWorkerModule.
 */
@Global()
@Module({
  imports: [
    ConfigModule,
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        connection: buildEmailQueueConnection(configService),
        prefix:
          configService.get<string>('EMAIL_QUEUE_PREFIX')?.trim() ||
          EMAIL_QUEUE_DEFAULT_PREFIX,
      }),
    }),
    BullModule.registerQueueAsync({
      name: EMAIL_QUEUE_NAME,
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        defaultJobOptions: {
          attempts: parsePositiveInt(
            configService.get<string>('EMAIL_QUEUE_ATTEMPTS'),
            3,
          ),
          backoff: {
            type: 'exponential' as const,
            delay: parsePositiveInt(
              configService.get<string>('EMAIL_QUEUE_BACKOFF_MS'),
              30_000,
            ),
          },
          removeOnComplete: {
            age: 24 * 60 * 60,
            count: 1000,
          },
          removeOnFail: {
            age: 30 * 24 * 60 * 60,
            count: 5000,
          },
        },
      }),
    }),
  ],
  providers: [
    EmailService,
    EmailQueueService,
    { provide: EMAIL_QUEUE_SERVICE, useExisting: EmailQueueService },
  ],
  exports: [
    EmailService,
    EmailQueueService,
    EMAIL_QUEUE_SERVICE,
  ],
})
export class EmailModule {}
