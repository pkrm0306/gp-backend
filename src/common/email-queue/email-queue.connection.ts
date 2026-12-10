import { ConfigService } from '@nestjs/config';
import type { ConnectionOptions } from 'bullmq';

/**
 * Builds the BullMQ Redis connection from the same env vars used by
 * `RedisService`, so the queue and cache share one Redis instance.
 *
 * `maxRetriesPerRequest: null` is required by BullMQ workers (blocking commands
 * must be allowed to wait).
 */
export function buildEmailQueueConnection(
  configService: ConfigService,
): ConnectionOptions {
  const redisUrl = (configService.get<string>('REDIS_URL') || '').trim();
  const tlsRaw = (
    configService.get<string>('REDIS_TLS') || 'false'
  ).toLowerCase();
  const useTls =
    tlsRaw === 'true' || redisUrl.toLowerCase().startsWith('rediss://');

  if (redisUrl) {
    return {
      url: redisUrl,
      maxRetriesPerRequest: null,
      ...(useTls ? { tls: {} } : {}),
    };
  }

  const host = configService.get<string>('REDIS_HOST') || '127.0.0.1';
  const port = parseInt(configService.get<string>('REDIS_PORT') || '6379', 10);
  const db = parseInt(configService.get<string>('REDIS_DB') || '0', 10);
  const password = configService.get<string>('REDIS_PASSWORD') || undefined;

  return {
    host,
    port: Number.isFinite(port) ? port : 6379,
    db: Number.isFinite(db) ? db : 0,
    ...(password ? { password } : {}),
    maxRetriesPerRequest: null,
    ...(useTls ? { tls: {} } : {}),
  };
}
