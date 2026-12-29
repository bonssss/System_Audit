import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { canAccessProject, getCurrentUser } from '@/lib/auth';
import { compareSeverity } from '@ai-scanner/shared';
import { failStuckScans } from '@/lib/scanner-service';
import { errorResponse } from '@/lib/request-limits';

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    await failStuckScans(user.id);

    const scanIncludes = {
      project: true,
      statistics: true,
      languages: {
        orderBy: { linesOfCode: 'desc' as const },
      },
      dependencies: true,
      issues: {
        orderBy: { createdAt: 'desc' as const },
      },
      files: true,
      reports: {
        select: { id: true, format: true, createdAt: true },
      },
    };

    let scan = await db.scan.findUnique({
      where: { id },
      include: scanIncludes,
    });

    // If not found by scan ID, check if id is a project ID and load its latest scan
    if (!scan) {
      scan = await db.scan.findFirst({
        where: { projectId: id },
        orderBy: { createdAt: 'desc' },
        include: scanIncludes,
      });
    }

    if (!scan) {
      return NextResponse.json({ success: false, error: 'Scan not found' }, { status: 404 });
    }

    if (!canAccessProject(user, scan.project)) {
      return NextResponse.json({ success: false, error: 'Forbidden: Access denied to this scan' }, { status: 403 });
    }

    // Parse remediationJson and vulnerabilitiesJson safely
    const formattedIssues = [...scan.issues].sort(compareSeverity).map((i) => {
      let remediation = null;
      if (i.remediationJson) {
        try {
          remediation = typeof i.remediationJson === 'string' ? JSON.parse(i.remediationJson) : i.remediationJson;
        } catch {
          remediation = null;
        }
      }
      return {
        ...i,
        remediation,
        location: {
          filePath: i.filePath,
          startLine: i.startLine,
          endLine: i.endLine,
          snippet: i.snippet,
        },
      };
    });

    const formattedDeps = scan.dependencies.map((d) => {
      let vulnerabilities = [];
      if (d.vulnerabilitiesJson) {
        try {
          vulnerabilities = typeof d.vulnerabilitiesJson === 'string' ? JSON.parse(d.vulnerabilitiesJson) : d.vulnerabilitiesJson;
        } catch {
          vulnerabilities = [];
        }
      }
      return {
        ...d,
        vulnerabilities,
      };
    });

    // The import graph has no table of its own; the stored JSON report is its only copy
    const jsonReport = await db.report.findFirst({
      where: { scanId: scan.id, format: 'JSON' },
      select: { content: true },
    });
    let architecture = null;
    let notices: string[] = [];
    if (jsonReport?.content) {
      try {
        const stored = JSON.parse(jsonReport.content);
        architecture = stored.architecture ?? null;
        notices = stored.notices ?? [];
      } catch {
        architecture = null;
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        ...scan,
        architecture,
        notices,
        issues: formattedIssues,
        dependencies: formattedDeps,
      },
    });
  } catch (err) {
    return errorResponse(err);
  }
}
