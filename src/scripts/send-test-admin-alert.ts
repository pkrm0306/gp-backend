/**
 * Send a sample admin alert (same SMTP path as vendor lifecycle notifications).
 *
 * Usage:
 *   pnpm email:admin-test
 */
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { getModelToken } from '@nestjs/mongoose';
import { NestFactory } from '@nestjs/core';
import { Notification } from '../common/schemas/notification.schema';
import { EmailService } from '../common/services/email.service';
import { AdminSystemNotificationService } from '../notifications/helpers/admin-system-notification.service';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: '.env' }),
  ],
  providers: [
    AdminSystemNotificationService,
    {
      provide: getModelToken(Notification.name),
      useValue: { create: async () => ({}) },
    },
    {
      provide: EmailService,
      useFactory: (config: ConfigService) =>
        new EmailService(config, {
          isEnabled: false,
          enqueue: async () => false,
        } as any),
      inject: [ConfigService],
    },
  ],
})
class AdminAlertTestModule {}

async function run() {
  const app = await NestFactory.createApplicationContext(AdminAlertTestModule, {
    logger: ['error', 'warn', 'log'],
  });

  try {
    const adminNotifications = app.get(AdminSystemNotificationService);
    await adminNotifications.sendAdminAlertEmail({
      subject: 'GreenPro — Vendor Registration OTP (admin test)',
      html: '<p>Test admin alert — vendor registration OTP notification path.</p>',
      text: 'Test admin alert — vendor registration OTP notification path.',
      ccGroups: ['SHEshi'],
      immediate: true,
    });
    console.log('\nOK — admin alert test email sent (check rmeghana184@gmail.com To/CC)\n');
  } finally {
    await app.close();
  }
}

run().catch((err) => {
  console.error('\nFailed to send admin alert test:', err?.message || err);
  process.exit(1);
});
