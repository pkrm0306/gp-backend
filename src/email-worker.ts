/**
 * Standalone BullMQ email worker.
 *
 * Run by the dedicated `queue` Docker service. It does not start an HTTP server
 * and needs no database connection — only Redis and SMTP credentials.
 *
 * Usage:
 *   pnpm start:email-worker
 *   node dist/src/email-worker.js
 */
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { EmailWorkerModule } from './common/email-queue/email-worker.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.createApplicationContext(EmailWorkerModule, {
    logger: ['error', 'warn', 'log'],
  });
  app.enableShutdownHooks();
  Logger.log(
    'Email worker started — consuming BullMQ email queue',
    'EmailWorker',
  );
}

bootstrap().catch((error: unknown) => {
  Logger.error(
    `Email worker failed to start: ${(error as Error)?.message || error}`,
    undefined,
    'EmailWorker',
  );
  process.exit(1);
});
