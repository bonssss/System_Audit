import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { hashPassword, newPasswordSchema, setSessionCookie } from '@/lib/auth';
import { clientIp, enforceRateLimit } from '@/lib/rate-limit';
import { errorResponse, LIMITS, readJsonLimited } from '@/lib/request-limits';
import { z } from 'zod';

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100, 'Name must be at most 100 characters'),
  email: z.string().email('Invalid email address'),
  password: newPasswordSchema,
});

export async function POST(req: NextRequest) {
  try {
    const body = await readJsonLimited(req, LIMITS.authBodyBytes);
    const parsed = registerSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || 'Invalid registration data' },
        { status: 400 }
      );
    }

    const { name, email, password } = parsed.data;

    await enforceRateLimit('registerIp', clientIp(req));

    const existing = await db.user.findUnique({
      where: { email: email.toLowerCase() },
    });

    if (existing) {
      return NextResponse.json(
        { success: false, error: 'A user with this email address already exists' },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);

    const user = await db.user.create({
      data: {
        name,
        email: email.toLowerCase(),
        passwordHash,
        // Never taken from the request: elevated roles are granted out of band
        role: 'DEVELOPER',
      },
    });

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
