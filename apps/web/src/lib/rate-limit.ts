import { createHash } from 'crypto';
import { db } from './db';
import { logger } from './logger';
import { HttpError } from './request-limits';

const MINUTE = 60;
const HOUR = 60 * MINUTE;

export const RATE_LIMITS = {
  /** Per account, so guessing one password is limited whatever address it comes from */
  loginAccount: { max: 10, windowSeconds: 15 * MINUTE },
  loginIp: { max: 50, windowSeconds: 15 * MINUTE },
  registerIp: { max: 10, windowSeconds: HOUR },
  /** Low, because every attempt can send someone an email */
  resetEmailAccount: { max: 3, windowSeconds: HOUR },
  resetEmailIp: { max: 10, windowSeconds: HOUR },
  scanUser: { max: 30, windowSeconds: HOUR },
  /** Password checks by someone already signed in */
  passwordUser: { max: 10, windowSeconds: 15 * MINUTE },
} as const;

type RateLimitName = keyof typeof RATE_LIMITS;

// Hashed so the table holds no emails or IP addresses and keys have a fixed length
function rateLimitKey(name: RateLimitName, subject: string): string {
  return `${name}:${createHash('sha256').update(subject).digest('hex')}`;
}

/**
 * Counts one attempt and throws a 429 HttpError once the limit is exceeded.
 * Counters live in Postgres so they hold across restarts and multiple instances.
 */
export async function enforceRateLimit(name: RateLimitName, subject: string): Promise<void> {
  const { max, windowSeconds } = RATE_LIMITS[name];
  const key = rateLimitKey(name, subject);

  let row: { count: number; retryAfter: number } | undefined;
  try {
    // A single statement, so concurrent requests cannot slip past the count
    [row] = await db.$queryRaw<{ count: number; retryAfter: number }[]>`
      INSERT INTO "RateLimit" ("key", "count", "resetAt")
      VALUES (${key}, 1, now() + make_interval(secs => ${windowSeconds}))
      ON CONFLICT ("key") DO UPDATE SET
        "count" = CASE WHEN "RateLimit"."resetAt" <= now() THEN 1 ELSE "RateLimit"."count" + 1 END,
        "resetAt" = CASE WHEN "RateLimit"."resetAt" <= now() THEN EXCLUDED."resetAt" ELSE "RateLimit"."resetAt" END
      RETURNING "count", CEIL(EXTRACT(EPOCH FROM "resetAt" - now()))::int AS "retryAfter"
    `;
    if (Math.random() < 0.01) {
      await db.$executeRaw`DELETE FROM "RateLimit" WHERE "resetAt" <= now()`;
    }
  } catch (err) {
    // Allow the request: everything guarded here needs the same database to succeed anyway
    logger.error({ err, name }, 'Rate limit check failed. Is the RateLimit table missing? Run prisma db push');
    return;
  }

  if (row && row.count > max) {
    const minutes = Math.max(1, Math.ceil(row.retryAfter / 60));
    throw new HttpError(429, `Too many attempts. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`, {
      'Retry-After': String(Math.max(1, row.retryAfter)),
    });
  }
}

export async function resetRateLimit(name: RateLimitName, subject: string): Promise<void> {
  const key = rateLimitKey(name, subject);
  await db.$executeRaw`DELETE FROM "RateLimit" WHERE "key" = ${key}`.catch((err) =>
    logger.error({ err, name }, 'Rate limit reset failed')
  );
}

/**
 * Best-effort client address. The last X-Forwarded-For entry is the one added by the nearest
 * proxy; without a proxy in front, clients can forge it, so never rely on this alone.
 */
export function clientIp(req: Request): string {
  return req.headers.get('x-forwarded-for')?.split(',').pop()?.trim() || 'unknown';
}
