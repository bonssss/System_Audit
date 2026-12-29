import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { executeProjectScan, extractZipFiles } from '@/lib/scanner-service';
import { downloadGitRepository } from '@/lib/git-downloader';
import { enforceRateLimit } from '@/lib/rate-limit';
import { HttpError, httpErrorResponse, LIMITS, readBodyLimited, readJsonLimited } from '@/lib/request-limits';
import { SAMPLE_PROJECTS } from '@/lib/sample-projects';
import { canAccessProject, getCurrentUser } from '@/lib/auth';
import { ProjectFileEntry } from '@ai-scanner/scanner-core';
import { z } from 'zod';

// Room for the multipart boundaries and the other form fields
const MULTIPART_OVERHEAD_BYTES = 64 * 1024;

const SourceFilesSchema = z
  .array(z.object({ path: z.string().min(1).max(1024), content: z.string() }))
  .max(LIMITS.fileCount);

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    const userId = user.id;

    await enforceRateLimit('scanUser', userId);

    const contentType = req.headers.get('content-type') || '';

    let projectId = '';
    let files: ProjectFileEntry[] = [];

    if (contentType.includes('multipart/form-data')) {
      const rawBody = await readBodyLimited(req, LIMITS.archiveBytes + MULTIPART_OVERHEAD_BYTES, 'Upload');
      const formData = await new Response(rawBody, { headers: { 'Content-Type': contentType } }).formData();
      projectId = (formData.get('projectId') as string) || '';
      const projectName = (formData.get('projectName') as string) || 'Uploaded Project';
      const file = formData.get('file') as File | null;

      if (!file) {
        return NextResponse.json({ success: false, error: 'No ZIP archive selected' }, { status: 400 });
      }

      const buffer = Buffer.from(await file.arrayBuffer());
      files = await extractZipFiles(buffer);

      if (files.length === 0) {
        return NextResponse.json({ success: false, error: 'ZIP archive contains no supported code files' }, { status: 400 });
      }

      // If projectId provided, verify ownership
      if (projectId) {
        const existingProj = await db.project.findUnique({
          where: { id: projectId },
          select: { userId: true },
        });
        if (!existingProj) {
          return NextResponse.json({ success: false, error: 'Project not found' }, { status: 404 });
        }
        if (!canAccessProject(user, existingProj)) {
          return NextResponse.json({ success: false, error: 'Forbidden: Access denied to this project' }, { status: 403 });
        }
      } else {
        const proj = await db.project.create({
          data: {
            name: projectName,
            sourceType: 'ZIP_UPLOAD',
            userId: userId,
          },
        });
        projectId = proj.id;
      }
    } else {
      const body = await readJsonLimited(req, LIMITS.sourceJsonBytes);
      projectId = body.projectId;
      const gitUrl = body.gitUrl;
      const projectName = body.projectName;
      const sampleId = body.sampleId;

      if (projectId && projectId !== 'sandbox') {
        const existingProj = await db.project.findUnique({
          where: { id: projectId },
          select: { userId: true },
        });
        if (!existingProj) {
          return NextResponse.json({ success: false, error: 'Project not found' }, { status: 404 });
        }
        if (!canAccessProject(user, existingProj)) {
          return NextResponse.json({ success: false, error: 'Forbidden: Access denied to this project' }, { status: 403 });
        }
      } else if (projectId === 'sandbox') {
        projectId = '';
      }

      if (gitUrl) {
        // Handle Git repository URL
        const gitResult = await downloadGitRepository(gitUrl);
        files = gitResult.files;

        if (files.length === 0) {
          return NextResponse.json({ success: false, error: 'No code files found in repository' }, { status: 400 });
        }

        if (!projectId) {
          const proj = await db.project.create({
            data: {
              name: projectName || gitResult.repoName,
              repositoryUrl: gitUrl,
              defaultBranch: gitResult.defaultBranch,
              sourceType: 'GITHUB',
              userId: userId,
            },
          });
          projectId = proj.id;
        }
      } else if (sampleId) {
        const sample = SAMPLE_PROJECTS.find((s) => s.id === sampleId);
        if (!sample) {
          return NextResponse.json({ success: false, error: 'Sample project not found' }, { status: 404 });
        }

        if (!projectId) {
          const proj = await db.project.create({
            data: {
              name: sample.name,
              description: sample.description,
              sourceType: 'LOCAL',
              userId: userId,
            },
          });
          projectId = proj.id;
        }

        files = sample.files;
      } else if (body.files && Array.isArray(body.files)) {
        const parsedFiles = SourceFilesSchema.safeParse(body.files);
        if (!parsedFiles.success) {
          throw new HttpError(400, `"files" must be a list of up to ${LIMITS.fileCount} { path, content } entries`);
        }
        files = parsedFiles.data.map((f) => ({ ...f, size: f.content.length }));
        if (!projectId) {
          const proj = await db.project.create({
            data: {
              name: projectName || 'AST Sandbox Code',
              sourceType: 'LOCAL',
              userId: userId,
            },
          });
          projectId = proj.id;
        }
      }
    }

    if (!projectId) {
      return NextResponse.json({ success: false, error: 'Could not create or locate project' }, { status: 400 });
    }

    if (files.length === 0) {
      return NextResponse.json({ success: false, error: 'No files provided for scan' }, { status: 400 });
    }

    // Launch scan
    const scanResult = await executeProjectScan(projectId, files);

    return NextResponse.json({
      success: true,
      data: {
        scanId: scanResult.id,
        projectId,
        scores: scanResult.scores,
        metrics: scanResult.metrics,
        issuesCount: scanResult.issues.length,
      },
    });
  } catch (err: any) {
    const known = httpErrorResponse(err);
    if (known) return known;
    return NextResponse.json({ success: false, error: err.message || 'Scan execution failed' }, { status: 500 });
  }
}

