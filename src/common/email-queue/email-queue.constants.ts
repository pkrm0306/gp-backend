/** BullMQ queue that carries outbound email jobs. */
export const EMAIL_QUEUE_NAME = 'email';

/** Job name used for every send in the email queue. */
export const EMAIL_JOB_SEND = 'send';

/** Default key prefix so queue keys do not collide in a shared Redis. */
export const EMAIL_QUEUE_DEFAULT_PREFIX = 'greenpro:bull';
