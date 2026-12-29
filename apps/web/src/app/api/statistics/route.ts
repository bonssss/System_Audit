import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { breakDown, countFindings, DashboardStats, newestPerProject, OPEN_STATUSES } from '@/lib/dashboard-stats';
import { errorResponse } from '@/lib/request-limits';

const SCORES = [
  ['Security', 'securityScore'],
  ['Code quality', 'qualityScore'],
  ['Performance', 'perfScore'],
  ['Architecture', 'archScore'],
  ['Maintainability', 'maintainabilityScore'],
  ['Documentation', 'docScore'],
  ['Tests', 'testScore'],
] as const;

/** The numbers behind the dashboard's charts, for the signed-in user's own projects */
export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const own = { status: 'COMPLETED', project: { userId: user.id } };
    const scans = await db.scan.findMany({
      where: own,
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        projectId: true,
        createdAt: true,
        overallScore: true,
        securityScore: true,
        qualityScore: true,
        perfScore: true,
        archScore: true,
        maintainabilityScore: true,
        docScore: true,
        testScore: true,
        project: { select: { name: true } },
      },
    });
    const newest = newestPerProject(scans);
    const inNewest = { scanId: { in: newest.map((s) => s.id) } };

    const [perScan, openByRule, languages] = await Promise.all([
      db.issue.groupBy({ by: ['scanId', 'severity', 'status'], where: { scan: own }, _count: { _all: true } }),
      db.issue.groupBy({ by: ['ruleId', 'severity'], where: { ...inNewest, status: { in: OPEN_STATUSES } }, _count: { _all: true } }),
      db.languageMetric.groupBy({ by: ['language'], where: inNewest, _sum: { linesOfCode: true } }),
    ]);

    const groups = perScan.map((g) => ({ ...g, count: g._count._all }));
    const found = countFindings(groups);
    const newestIds = new Set(newest.map((s) => s.id));

    const data: DashboardStats = {
      scans: scans.map((s) => ({
        id: s.id,
        projectId: s.projectId,
        projectName: s.project.name,
        at: s.createdAt.toISOString(),
        score: s.overallScore,
        ...(found.get(s.id) ?? { urgent: 0, other: 0 }),
      })),
      dealtWith: groups
        .filter((g) => newestIds.has(g.scanId) && !OPEN_STATUSES.includes(g.status) && g.status !== 'IN_TESTS')
        .reduce((n, g) => n + g.count, 0),
      ...breakDown(openByRule.map((g) => ({ ...g, count: g._count._all }))),
      scores: newest.length
        ? SCORES.map(([name, key]) => ({ name, value: Math.round(newest.reduce((n, s) => n + s[key], 0) / newest.length) })).sort(
            (a, b) => a.value - b.value
          )
        : [],
      languages: languages
        .map((l) => ({ name: l.language, lines: l._sum.linesOfCode ?? 0 }))
        .filter((l) => l.lines > 0)
        .sort((a, b) => b.lines - a.lines),
    };
    return NextResponse.json({ success: true, data });
  } catch (err) {
    return errorResponse(err);
  }
}
