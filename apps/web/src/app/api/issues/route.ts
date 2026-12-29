import { NextRequest, NextResponse } from 'next/server';
import type { Issue } from '@prisma/client';
import { db } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { SEVERITIES } from '@ai-scanner/shared';

const MAX_ISSUES = 100;

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const scanId = req.nextUrl.searchParams.get('scanId');
    const severity = req.nextUrl.searchParams.get('severity');
    const category = req.nextUrl.searchParams.get('category');
    const status = req.nextUrl.searchParams.get('status');

    const projectFilter = { userId: user.id };
    const where: any = {
      scan: {
        project: projectFilter,
      },
    };

    if (scanId) where.scanId = scanId;
    if (category && category !== 'ALL') where.category = category;
    if (status && status !== 'ALL') where.status = status;

    // Severity is text, so the database cannot order by it. Filling the page one severity
    // at a time keeps the limit from cutting off the more severe issues.
    const severities = severity && severity !== 'ALL' ? [severity] : SEVERITIES;
    const issues: Issue[] = [];
    for (const level of severities) {
      if (issues.length >= MAX_ISSUES) break;
      issues.push(
        ...(await db.issue.findMany({
          where: { ...where, severity: level },
          orderBy: { createdAt: 'desc' },
          take: MAX_ISSUES - issues.length,
        }))
      );
    }

    const formatted = issues.map((i) => ({
      ...i,
      remediation: i.remediationJson ? JSON.parse(i.remediationJson) : null,
      location: {
        filePath: i.filePath,
        startLine: i.startLine,
        endLine: i.endLine,
        snippet: i.snippet,
      },
    }));

    return NextResponse.json({ success: true, data: formatted });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
