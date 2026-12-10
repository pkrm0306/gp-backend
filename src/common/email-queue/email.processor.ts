import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { EmailService } from '../services/email.service';
import { EMAIL_QUEUE_NAME } from './email-queue.constants';
import { EmailJobData } from './email-job.types';

function resolveConcurrency(): number {
  const raw = parseInt(process.env.EMAIL_WORKER_CONCURRENCY || '2', 10);
  return Math.max(1, Number.isFinite(raw) ? raw : 2);
}

/**
 * Worker-side consumer. Runs in the dedicated `queue` Docker service.
 *
 * `sendEmailNow` returns `false` on SMTP failure; throwing here lets BullMQ
 * retry the job with the configured backoff, and retain it in the `failed` set
 * after the final attempt.
 */
@Processor(EMAIL_QUEUE_NAME, { concurrency: resolveConcurrency() })
export class EmailProcessor extends WorkerHost {
  private readonly logger = new Logger(EmailProcessor.name);

  constructor(private readonly emailService: EmailService) {
    super();
  }

  async process(job: Job<EmailJobData>): Promise<void> {
    const data = job.data;
    const attempt = job.attemptsMade + 1;
    const maxAttempts = job.opts.attempts ?? 1;

    this.logger.log(
      `[${job.id}] Sending email attempt ${attempt}/${maxAttempts} to ${data.to} — "${data.subject}"`,
    );

    const delivered = await this.emailService.sendEmailNow(data);
    if (!delivered) {
      throw new Error(`Email delivery failed for ${data.to}`);
    }
  }

  @OnWorkerEvent('completed')
  onCompleted(job: Job<EmailJobData>): void {
    this.logger.log(
      `[${job.id}] Email delivered to ${job.data.to} — "${job.data.subject}"`,
    );
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job<EmailJobData> | undefined, error: Error): void {
    const maxAttempts = job?.opts.attempts ?? 1;
    const attempt = (job?.attemptsMade ?? 0) + 1;
    const recipient = job?.data?.to ?? 'unknown recipient';

    this.logger.error(
      `[${job?.id ?? 'unknown'}] Email attempt ${attempt}/${maxAttempts} failed for ${recipient}: ${
        error?.message || 'unknown error'
      }`,
    );

    if (attempt >= maxAttempts) {
      this.logger.error(
        `[${job?.id ?? 'unknown'}] Email permanently failed; retained in the queue failed set.`,
      );
    }
  }

  @OnWorkerEvent('error')
  onError(error: Error): void {
    this.logger.error(
      `Email worker error: ${error?.message || 'unknown error'}`,
    );
  }
}
