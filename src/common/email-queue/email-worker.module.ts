import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { EmailModule } from '../email.module';
import { EmailProcessor } from './email.processor';

/**
 * Worker-only module used by `src/email-worker.ts`.
 *
 * The API imports `EmailModule` without this module, so only the dedicated
 * `queue` Docker service consumes email jobs.
 */
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '.env.local'],
    }),
    EmailModule,
  ],
  providers: [EmailProcessor],
})
export class EmailWorkerModule {}
