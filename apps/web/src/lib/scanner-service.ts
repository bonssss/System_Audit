import { ProjectScanner, ProjectFileEntry } from '@ai-scanner/scanner-core';
import { ScanIssue, ScanResult } from '@ai-scanner/shared';
import { generateJsonReport } from '@ai-scanner/reports';
import { db } from './db';
import { logger } from './logger';
import { HttpError, LIMITS, tooLarge } from './request-limits';
import JSZip from 'jszip';

/**
 * Sanitize string for PostgreSQL UTF-8 text columns (removes null byte \0 which causes Postgres error 22021)
 */
function cleanUtf8(str: string | null | undefined): string {
  if (!str) return '';
  return str.replace(/\0/g, '').replace(/[\u0000]/g, '');
}

const BINARY_EXTENSIONS = /\.(png|jpe?g|gif|ico|webp|woff2?|ttf|eot|otf|mp3|mp4|mov|avi|webm|pdf|zip|tar|gz|7z|rar|exe|dll|so|dylib|bin|iso|dmg|class|jar|pyc|wasm)$/i;

/**
 * Decompresses one entry, stopping once it exceeds maxBytes. The size declared in the
 * archive is not trusted because a zip bomb can lie about it.
 */
function readZipEntry(entry: JSZip.JSZipObject, maxBytes: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    // JSZip returns an old-style stream without async iteration, hence the events
    const stream = entry.nodeStream('nodebuffer');
    stream.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > maxBytes) {
        stream.pause();
        reject(tooLarge('Extracted source code', LIMITS.extractedBytes));
        return;
      }
      chunks.push(chunk);
    });
    stream.on('error', reject);
    stream.on('end', () => resolve(Buffer.concat(chunks)));
  });
}

export async function extractZipFiles(buffer: Buffer): Promise<ProjectFileEntry[]> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(buffer);
  } catch {
    throw new HttpError(400, 'The file is not a valid ZIP archive');
  }
  const files: ProjectFileEntry[] = [];
  let remainingBytes: number = LIMITS.extractedBytes;

  const entries = Object.entries(zip.files);
  for (const [rawPath, zipEntry] of entries) {
    if (zipEntry.dir) continue;
    // Normalize path and skip system/junk directories
    const path = rawPath.replace(/\\/g, '/');
    if (
      path.includes('__MACOSX') ||
      path.includes('.git/') ||
      path.includes('node_modules/') ||
      path.includes('.next/') ||
      path.includes('dist/') ||
      path.includes('build/') ||
      BINARY_EXTENSIONS.test(path)
    ) {
      continue;
    }

    if (files.length >= LIMITS.fileCount) {
      throw new HttpError(413, `Project has too many source files (maximum ${LIMITS.fileCount})`);
    }

    try {
      const raw = await readZipEntry(zipEntry, remainingBytes);
      remainingBytes -= raw.length;
      const content = cleanUtf8(raw.toString('utf8'));
      files.push({
        path,
        content,
        size: content.length,
      });
    } catch (err) {
      if (err instanceof HttpError) throw err;
      // skip unreadable binary files
    }
  }

  return files;
}

const ISSUES_PER_INSERT = 1_000;
const FILE_RECORDS = 100;
/** Longer than any host lets a scan run, so a scan still running after this was cut off */
const STUCK_AFTER_MS = 15 * 60 * 1000;

/** Marks scans as failed when the server stopped in the middle of them. Otherwise they would run forever. */
export async function failStuckScans(userId: string): Promise<void> {
  await db.scan.updateMany({
    where: { status: { in: ['PENDING', 'RUNNING'] }, createdAt: { lt: new Date(Date.now() - STUCK_AFTER_MS) }, project: { userId } },
    data: { status: 'FAILED', errorMessage: 'The scan took too long and was stopped. Try a smaller project.' },
  });
}

type FindingIdentity = { ruleId: string; filePath: string; title: string; snippet?: string | null };
// Without the line number, which changes whenever code above it does
const findingKey = (f: FindingIdentity) => JSON.stringify([f.ruleId, cleanUtf8(f.filePath), cleanUtf8(f.snippet || f.title)]);

/**
 * Findings marked "Not a problem" in the project's previous scan, so the answer has to be given
 * only once. "Fixed" is not carried over: a finding that is still found was not fixed.
 */
async function loadDismissed(projectId: string): Promise<Map<string, ScanIssue['status']>> {
  const previous = await db.scan.findFirst({
    where: { projectId, status: 'COMPLETED' },
    orderBy: { createdAt: 'desc' },
    select: {
      issues: {
        where: { status: { in: ['FALSE_POSITIVE', 'MUTED'] } },
        select: { ruleId: true, filePath: true, title: true, snippet: true, status: true },
      },
    },
  });
  return new Map(previous?.issues.map((i) => [findingKey(i), i.status as ScanIssue['status']]));
}

export async function executeProjectScan(projectId: string, files: ProjectFileEntry[]): Promise<ScanResult> {
  const { id: scanId } = await db.scan.create({ data: { projectId, status: 'RUNNING' } });

  try {
    const dismissed = await loadDismissed(projectId);
    const result = await new ProjectScanner().runScan(files, {
      projectId,
      scanId,
      initialStatus: (issue) => dismissed.get(findingKey({ ...issue, ...issue.location })) ?? 'OPEN',
    });
    const { scores, metrics } = result;

    const issues = result.issues.map((iss) => ({
      scanId,
      ruleId: cleanUtf8(iss.ruleId),
      title: cleanUtf8(iss.title),
      description: cleanUtf8(iss.description),
      category: cleanUtf8(iss.category),
      severity: cleanUtf8(iss.severity),
      filePath: cleanUtf8(iss.location.filePath),
      startLine: iss.location.startLine,
      endLine: iss.location.endLine,
      snippet: cleanUtf8(iss.location.snippet),
      cwe: iss.cwe ? cleanUtf8(iss.cwe) : null,
      owaspCategory: iss.owaspCategory ? cleanUtf8(iss.owaspCategory) : null,
      remediationJson: iss.remediation ? cleanUtf8(JSON.stringify(iss.remediation)) : null,
      status: iss.status,
    }));
    for (let i = 0; i < issues.length; i += ISSUES_PER_INSERT) {
      await db.issue.createMany({ data: issues.slice(i, i + ISSUES_PER_INSERT) });
    }

    await db.statistics.create({
      data: {
        scanId,
        totalFiles: metrics.totalFiles,
        totalFolders: metrics.totalFolders,
        totalLines: metrics.totalLines,
        codeLines: metrics.codeLines,
        blankLines: metrics.blankLines,
        commentLines: metrics.commentLines,
        commentPercentage: metrics.commentPercentage,
        classesCount: metrics.classesCount,
        functionsCount: metrics.functionsCount,
        interfacesCount: metrics.interfacesCount,
        cyclomaticComplexity: metrics.cyclomaticComplexity,
        cognitiveComplexity: metrics.cognitiveComplexity,
        maintainabilityIndex: metrics.maintainabilityIndex,
        duplicateLinesCount: metrics.duplicateLinesCount,
        duplicatePercentage: metrics.duplicatePercentage,
        deadCodeInstances: metrics.deadCodeInstances,
      },
    });

    await db.languageMetric.createMany({
      data: result.languages.map((lang) => ({
        scanId,
        language: cleanUtf8(lang.language),
        filesCount: lang.filesCount,
        linesOfCode: lang.linesOfCode,
        blankLines: lang.blankLines,
        commentLines: lang.commentLines,
        percentage: lang.percentage,
        color: cleanUtf8(lang.color),
      })),
    });

    await db.dependency.createMany({
      data: result.dependencies.map((dep) => ({
        scanId,
        name: cleanUtf8(dep.name),
        currentVersion: cleanUtf8(dep.currentVersion),
        license: cleanUtf8(dep.license || 'Unknown'),
        isDirect: dep.isDirect,
        ecosystem: cleanUtf8(dep.ecosystem),
        vulnerabilitiesJson: cleanUtf8(JSON.stringify(dep.vulnerabilities)),
      })),
    });

    await db.fileRecord.createMany({
      data: files.slice(0, FILE_RECORDS).map((file) => ({
        scanId,
        filePath: cleanUtf8(file.path),
        linesCount: file.content.split(/\r?\n/).length,
        fileSize: file.size,
        language: cleanUtf8(file.path.split('.').pop() || 'txt'),
      })),
    });

    // Only the JSON report is stored: it holds data that is not in other tables.
    // HTML, PDF and CSV are generated when downloaded.
    await db.report.create({
      data: { scanId, format: 'JSON', content: cleanUtf8(generateJsonReport(result)) },
    });

    // Last, so a scan is never shown as completed while its results are still being saved
    await db.$transaction([
      db.scan.update({
        where: { id: scanId },
        data: {
          status: 'COMPLETED',
          durationMs: result.durationMs,
          overallScore: scores.overall,
          grade: scores.grade,
          securityScore: scores.security,
          qualityScore: scores.quality,
          perfScore: scores.performance,
          archScore: scores.architecture,
          maintainabilityScore: scores.maintainability,
          docScore: scores.documentation,
          testScore: scores.testing,
          completedAt: new Date(),
        },
      }),
      db.project.update({
        where: { id: projectId },
        data: { latestScore: scores.overall, latestGrade: scores.grade, updatedAt: new Date() },
      }),
    ]);

    return { ...result, id: scanId };
  } catch (err) {
    logger.error({ err, scanId }, 'Project scan failed');
    // Shown to the user, so it must not contain internal details
    await db.scan
      .update({ where: { id: scanId }, data: { status: 'FAILED', errorMessage: 'Something went wrong on our side. Try the scan again.' } })
      .catch((e) => logger.error({ err: e, scanId }, 'Could not mark the scan as failed'));
    throw err;
  }
}
