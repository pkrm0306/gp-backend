import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Job, Queue } from 'bullmq';
import { EMAIL_JOB_SEND, EMAIL_QUEUE_NAME } from './email-queue.constants';
import type { EmailJobData, EmailQueuePort } from './email-job.types';

/**
 * Producer-side helper. Adds email jobs to BullMQ and never depends on
 * `EmailService`, which keeps the dependency graph acyclic.
 */
@Injectable()
export class EmailQueueService implements EmailQueuePort {
  private readonly logger = new Logger(EmailQueueService.name);
  private readonly enabled: boolean;
  private readonly enqueueTimeoutMs: number;

  constructor(
    @InjectQueue(EMAIL_QUEUE_NAME)
    private readonly queue: Queue<EmailJobData>,
    private readonly configService: ConfigService,
  ) {
    const queueFlag = String(
      this.configService.get<string>('EMAIL_QUEUE_ENABLED') ?? 'true',
    ).toLowerCase();
    const redisFlag = String(
      this.configService.get<string>('REDIS_ENABLED') ?? 'true',
    ).toLowerCase();
    this.enabled = queueFlag !== 'false' && redisFlag !== 'false';

    const timeoutRaw = parseInt(
      this.configService.get<string>('EMAIL_QUEUE_ENQUEUE_TIMEOUT_MS') ||
        '2000',
      10,
    );
    this.enqueueTimeoutMs = Math.max(
      250,
      Number.isFinite(timeoutRaw) ? timeoutRaw : 2000,
    );

    if (!this.enabled) {
      this.logger.warn(
        'Email queue disabled (EMAIL_QUEUE_ENABLED/REDIS_ENABLED=false); emails will be sent inline.',
      );
    }
  }

  get isEnabled(): boolean {
    return this.enabled;
  }

  /**
   * Adds one email job. Returns `false` when the queue is disabled.
   * Throws when Redis rejects/times out so the caller can fall back inline.
   */
  async enqueue(data: EmailJobData): Promise<boolean> {
    if (!this.enabled) {
      return false;
    }

    const addPromise = this.queue.add(EMAIL_JOB_SEND, data);
    try {
      const job = await this.withTimeout(addPromise);
      this.logger.log(
        `Email queued (job ${job.id}) to ${data.to} — "${data.subject}"`,
      );
      return true;
    } catch (error) {
      // If the add resolves after the timeout, remove it so the inline
      // fallback does not result in a duplicate send.
      addPromise
        .then((job) => job?.remove?.().catch(() => undefined))
        .catch(() => undefined);

      this.logger.warn(
        `Email enqueue failed for ${data.to}; falling back inline: ${
          (error as Error)?.message || 'unknown error'
        }`,
      );
      throw error;
    }
  }

  private withTimeout<T>(promise: Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(
          new Error(`queue add timed out after ${this.enqueueTimeoutMs}ms`),
        );
      }, this.enqueueTimeoutMs);

      promise.then(
        (value) => {
          clearTimeout(timer);
          resolve(value);
        },
        (error) => {
          clearTimeout(timer);
          reject(error);
        },
      );
    });
  }
}

export type EmailQueueJob = Job<EmailJobData>;
