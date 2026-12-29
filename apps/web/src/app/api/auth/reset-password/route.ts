import { NextRequest, NextResponse } from 'next/server';
import { findUserByResetToken, hashPassword, newPasswordSchema, setSessionCookie } from '@/lib/auth';
import { db } from '@/lib/db';
import { resetRateLimit } from '@/lib/rate-limit';
import { errorResponse, HttpError, LIMITS, readJsonLimited } from '@/lib/request-limits';

/** Sets a new password with the code from the email, and signs in. Every other device is signed out. */
export async function POST(req: NextRequest) {
  try {
    const body = await readJsonLimited(req, LIMITS.authBodyBytes);
    const parsed = newPasswordSchema.safeParse(body?.password);
    if (!parsed.success) throw new HttpError(400, parsed.error.issues[0].message);

    const expired = () => new HttpError(400, 'This link has expired or was already used. Ask for a new one.');
    const user = await findUserByResetToken(String(body.token ?? ''));
    if (!user) throw expired();

    // Matching the old hash too means that of two simultaneous requests only one succeeds
    const passwordHash = await hashPassword(parsed.data);
    const { count } = await db.user.updateMany({
      where: { id: user.id, passwordHash: user.passwordHash },
      data: { passwordHash },
    });
    if (count === 0) throw expired();
    await resetRateLimit('loginAccount', user.email);

    const response = NextResponse.json({ success: true });
    setSessionCookie(response, { ...user, passwordHash });
    return response;
  } catch (err) {
    return errorResponse(err);
  }
}
