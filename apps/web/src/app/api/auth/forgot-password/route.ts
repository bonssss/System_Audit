import { after, NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createResetToken } from '@/lib/auth';
import { db } from '@/lib/db';
import { canSendEmail, sendPasswordResetEmail } from '@/lib/email';
import { logger } from '@/lib/logger';
import { clientIp, enforceRateLimit } from '@/lib/rate-limit';
import { errorResponse, HttpError, LIMITS, readJsonLimited } from '@/lib/request-limits';

const emailSchema = z.string().email();

/** Emails a reset link. The answer is the same whether or not the address has an account. */
export async function POST(req: NextRequest) {
  try {
    const body = await readJsonLimited(req, LIMITS.authBodyBytes);
    const parsed = emailSchema.safeParse(body?.email);
    if (!parsed.success) throw new HttpError(400, 'Invalid email address');
    if (!canSendEmail()) throw new HttpError(503, 'This site can\'t send email yet, so passwords can\'t be reset here.');

    const email = parsed.data.toLowerCase();
    await enforceRateLimit('resetEmailIp', clientIp(req));
    await enforceRateLimit('resetEmailAccount', email);

    // After the answer, because the time it takes would show whether there is an account
    after(async () => {
      try {
        const user = await db.user.findUnique({ where: { email } });
        if (user) await sendPasswordResetEmail(user.email, createResetToken(user));
      } catch (err) {
        logger.error({ err }, 'Password reset email could not be sent');
      }
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    return errorResponse(err);
  }
}
