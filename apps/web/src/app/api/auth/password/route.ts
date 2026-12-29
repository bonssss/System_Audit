import { NextRequest, NextResponse } from 'next/server';
import { confirmPassword, getCurrentUser, hashPassword, newPasswordSchema, setSessionCookie } from '@/lib/auth';
import { db } from '@/lib/db';
import { errorResponse, HttpError, LIMITS, readJsonLimited } from '@/lib/request-limits';

/** Changes the password. Every other device is signed out, because its token no longer matches. */
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const body = await readJsonLimited(req, LIMITS.authBodyBytes);
    const parsed = newPasswordSchema.safeParse(body?.newPassword);
    if (!parsed.success) throw new HttpError(400, parsed.error.issues[0].message);

    await confirmPassword(user.id, String(body.currentPassword ?? ''));
    const updated = await db.user.update({
      where: { id: user.id },
      data: { passwordHash: await hashPassword(parsed.data) },
    });

    const response = NextResponse.json({ success: true });
    setSessionCookie(response, updated);
    return response;
  } catch (err) {
    return errorResponse(err);
  }
}
