import type { SendMailOptions } from 'nodemailer';

/**
 * Options that travel with a queued email job.
 *
 * `attachments` is present so the immediate (non-queued) path can share the same
 * shape, but jobs with attachments are sent inline instead of being serialized
 * into Redis (see EmailService.sendEmail).
 */
export interface EmailJobOptions {
  rawHtml?: boolean;
  cc?: string | string[];
  bcc?: string | string[];
  primaryOnly?: boolean;
  skipAdminCc?: boolean;
  attachments?: SendMailOptions['attachments'];
}

export const EMAIL_QUEUE_SERVICE = Symbol('EMAIL_QUEUE_SERVICE');

/** Producer contract used by EmailService (no BullMQ import in this chain). */
export interface EmailQueuePort {
  readonly isEnabled: boolean;
  enqueue(data: EmailJobData): Promise<boolean>;
}

/**
 * Everything the worker needs to compose and deliver one email.
 *
 * Composition (GreenPro shell, inline CID images, CC merging) happens in the
 * worker so the request that queued the job stays fast and the payload stays
 * small.
 */
export interface EmailJobData {
  to: string;
  subject: string;
  htmlBody: string;
  textBody?: string;
  options?: EmailJobOptions;
  meta?: {
    /** Optional caller hint for logs (e.g. "website-newsletter"). */
    source?: string;
  };
}
