import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { failStuckScans } from '@/lib/scanner-service';
import { errorResponse } from '@/lib/request-limits';

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    await failStuckScans(user.id);

    const projects = await db.project.findMany({
      where: { userId: user.id },
      orderBy: { updatedAt: 'desc' },
      include: {
        _count: { select: { scans: true } },
        scans: {
          orderBy: { createdAt: 'desc' },
          take: 2,
          include: {
            issues: {
              where: { status: { in: ['OPEN', 'CONFIRMED'] } },
              select: { severity: true },
            },
          },
        },
      },
    });

    const formatted = projects.map((p) => {
      const [latestScan, previousScan] = p.scans;
      const issues = latestScan?.issues || [];
      const criticalCount = issues.filter((i) => i.severity === 'CRITICAL').length;
      const highCount = issues.filter((i) => i.severity === 'HIGH').length;

      return {
        id: p.id,
        name: p.name,
        description: p.description,
        repositoryUrl: p.repositoryUrl,
        branch: p.defaultBranch,
        sourceType: p.sourceType,
        createdAt: p.createdAt.toISOString(),
        updatedAt: p.updatedAt.toISOString(),
        latestScanId: latestScan?.id ?? null,
        latestScanStatus: latestScan?.status ?? null,
        previousScore: previousScan?.status === 'COMPLETED' ? previousScan.overallScore : null,
        lastScanDate: latestScan?.createdAt.toISOString() || null,
        latestScore: p.latestScore,
        latestGrade: p.latestGrade,
        scansCount: p._count.scans,
        criticalIssuesCount: criticalCount,
        highIssuesCount: highCount,
        openIssuesCount: issues.length,
      };
    });

    return NextResponse.json({ success: true, data: formatted });
  } catch (err) {
    return errorResponse(err);
  }
}
