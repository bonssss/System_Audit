import { NextRequest, NextResponse } from 'next/server';
import { clearSessionCookie, confirmPassword, getCurrentUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { errorResponse, LIMITS, readJsonLimited } from '@/lib/request-limits';

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (user) return NextResponse.json({ success: true, user });

    const response = NextResponse.json({ success: false, user: null }, { status: 401 });
    clearSessionCookie(response);
    return response;
  } catch (err) {
    return errorResponse(err);
  }
}

/** Deletes the account and everything in it */
export async function DELETE(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const body = await readJsonLimited(req, LIMITS.authBodyBytes);
    await confirmPassword(user.id, String(body?.password ?? ''));

    // Deleting only the user would keep their projects, without an owner
    await db.$transaction([
      db.project.deleteMany({ where: { userId: user.id } }),
      db.user.delete({ where: { id: user.id } }),
    ]);

    const response = NextResponse.json({ success: true });
    clearSessionCookie(response);
    return response;
  } catch (err) {
    return errorResponse(err);
  }
}
