import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { verifyPassword, setSessionCookie } from '@/lib/auth';
import { clientIp, enforceRateLimit, resetRateLimit } from '@/lib/rate-limit';
import { errorResponse, LIMITS, readJsonLimited } from '@/lib/request-limits';
import { z } from 'zod';

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

export async function POST(req: NextRequest) {
  try {
    const body = await readJsonLimited(req, LIMITS.authBodyBytes);
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || 'Invalid login data' },
        { status: 400 }
      );
    }

    const { email, password } = parsed.data;

    await enforceRateLimit('loginIp', clientIp(req));
    await enforceRateLimit('loginAccount', email.toLowerCase());

    const user = await db.user.findUnique({
      where: { email: email.toLowerCase() },
    });

    if (!user || !user.passwordHash) {
      return NextResponse.json(
        { success: false, error: 'Invalid email or password' },
        { status: 401 }
      );
    }

    const isMatch = await verifyPassword(password, user.passwordHash);
    if (!isMatch) {
      return NextResponse.json(
        { success: false, error: 'Invalid email or password' },
        { status: 401 }
      );
    }

    await resetRateLimit('loginAccount', email.toLowerCase());

    const response = NextResponse.json({
      success: true,
      data: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });

    setSessionCookie(response, user);

    return response;
  } catch (err) {
    return errorResponse(err);
  }
}
