import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { canAccessProject, getCurrentUser } from '@/lib/auth';
import { ISSUE_STATUSES } from '@ai-scanner/shared';
import { errorResponse, LIMITS, readJsonLimited } from '@/lib/request-limits';

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const body = await readJsonLimited(req, LIMITS.authBodyBytes);
    const status = body?.status;
    if (!ISSUE_STATUSES.includes(status)) {
      return NextResponse.json({ success: false, error: `Status must be one of ${ISSUE_STATUSES.join(', ')}` }, { status: 400 });
    }

    const existingIssue = await db.issue.findUnique({
      where: { id },
      include: {
        scan: {
          select: {
            project: { select: { userId: true } },
          },
        },
      },
    });

    if (!existingIssue) {
      return NextResponse.json({ success: false, error: 'Issue not found' }, { status: 404 });
    }

    if (!canAccessProject(user, existingIssue.scan.project)) {
      return NextResponse.json({ success: false, error: 'Forbidden: Access denied to this issue' }, { status: 403 });
    }

    const issue = await db.issue.update({
      where: { id },
      data: { status },
    });

    return NextResponse.json({ success: true, data: issue });
  } catch (err) {
    return errorResponse(err);
  }
}

