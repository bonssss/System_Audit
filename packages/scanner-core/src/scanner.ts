import {
  calculateProjectScores,
  compareSeverity,
  isTestPath,
  ScanIssue,
  ScanResult,
  STANDARD_RULES,
} from '@ai-scanner/shared';
import { SecurityAnalysisEngine } from '@ai-scanner/security';
import { analyzeProjectStatistics, ProjectFileEntry } from './modules/statistics';
import { analyzeCodeQuality } from './modules/quality';
import { analyzeComplexity } from './modules/complexity';
import { analyzeDependencies } from './modules/dependencies';
import { analyzePerformance } from './modules/performance';
import { analyzeArchitecture } from './modules/architecture';
import { analyzeApis } from './modules/api';
import { analyzeDatabase } from './modules/database';
import { analyzeTests } from './modules/tests';
import { analyzeDocumentation } from './modules/documentation';
import { analyzeRepositoryHealth } from './modules/git';

// Several detectors take quadratic time on a single line, so very long (usually minified)
// lines are cut off before analysis.
const MAX_LINE_LENGTH = 5_000;

function truncateLongLines(file: ProjectFileEntry): ProjectFileEntry {
  const lines = file.content.split('\n');
  if (!lines.some((line) => line.length > MAX_LINE_LENGTH)) return file;
  return { ...file, content: lines.map((line) => line.slice(0, MAX_LINE_LENGTH)).join('\n') };
}

// The analysis is line by line, so huge files (almost always generated) take very long.
// Dependency manifests are still read in full.
const MAX_ANALYZED_FILE_LENGTH = 1_000_000;

// Beyond this a longer list helps nobody, and one generated file can produce over 100,000
const MAX_FINDINGS = 5_000;

const byImportance = (a: ScanIssue, b: ScanIssue) =>
  Number(a.status === 'IN_TESTS') - Number(b.status === 'IN_TESTS') || compareSeverity(a, b);

// Scanning runs on the server's only thread; this lets other requests through
const breathe = () => new Promise<void>((resolve) => setImmediate(resolve));
const FILES_BETWEEN_BREAKS = 50;

/** Archives often hold everything in one folder. Its name says nothing about the files, even if it is "test". */
function commonFolder(files: ProjectFileEntry[]): string {
  const folder = files[0]?.path.match(/^[^/]+\//)?.[0] ?? '';
  return files.every((f) => f.path.startsWith(folder)) ? folder : '';
}

/** Findings in test files don't count, except skipped tests and real keys, which are a problem anywhere */
function isOnlyInTests(issue: ScanIssue, isTest: (path: string) => boolean): boolean {
  if (issue.category === 'TESTS' || (issue.ruleId === 'SEC-SECRET-001' && issue.severity === 'CRITICAL')) return false;
  return isTest(issue.location.filePath);
}

export interface ScanOptions {
  projectId: string;
  scanId?: string;
  /** The status a finding had before, for example because an earlier scan's reader dismissed it */
  previousStatus?: (issue: ScanIssue) => ScanIssue['status'] | undefined;
}

export class ProjectScanner {
  private securityEngine = new SecurityAnalysisEngine();

  public async runScan(originalFiles: ProjectFileEntry[], options: ScanOptions): Promise<ScanResult> {
    const startTime = Date.now();
    const files = originalFiles.filter((f) => f.content.length <= MAX_ANALYZED_FILE_LENGTH).map(truncateLongLines);
    const skippedCount = originalFiles.length - files.length;
    const scanId = options.scanId || `scan-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
    const root = commonFolder(originalFiles);
    const isTest = (path: string) => isTestPath(path.slice(root.length));
    const allIssues: ScanIssue[] = [];
    // Not push(...issues): spreading a very long list overflows the call stack
    const addIssues = (issues: ScanIssue[]) => {
      for (const issue of issues) allIssues.push(issue);
    };

    // 1. Security & Secrets scanning
    let dockerIssuesCount = 0;
    let k8sIssuesCount = 0;

    for (const [index, file] of files.entries()) {
      if (index % FILES_BETWEEN_BREAKS === 0) await breathe();
      const secIssues = this.securityEngine.scanFile(file.content, file.path);
      for (const iss of secIssues) {
        if (iss.category === 'DOCKER') dockerIssuesCount++;
        if (iss.category === 'KUBERNETES') k8sIssuesCount++;
        allIssues.push(iss);
      }
    }

    // 2. Code Quality & Code Smells
    await breathe();
    const qualityResult = analyzeCodeQuality(files);
    addIssues(qualityResult.issues);

    // 3. Complexity & Maintainability
    await breathe();
    const complexityResult = analyzeComplexity(files, isTest);
    addIssues(complexityResult.issues);

    // 4. Dependency & CVE Analysis
    await breathe();
    const depResult = analyzeDependencies(originalFiles); // manifests may be minified JSON
    addIssues(depResult.issues);

    // 5. Performance Analysis
    await breathe();
    const perfResult = analyzePerformance(files);
    addIssues(perfResult.issues);

    // 6. Architecture & Coupling
    await breathe();
    const archResult = analyzeArchitecture(files);
    addIssues(archResult.issues);

    // 7. API & Route Analysis
    await breathe();
    const apiResult = analyzeApis(files);
    addIssues(apiResult.issues);

    // 8. Database & Index Analysis
    await breathe();
    const dbResult = analyzeDatabase(files);
    addIssues(dbResult.issues);

    // 9. Testing & Coverage Check
    await breathe();
    const testResult = analyzeTests(files);
    addIssues(testResult.issues);

    // 10. Documentation & Debt Tracker
    await breathe();
    const docResult = analyzeDocumentation(files);
    addIssues(docResult.issues);

    // 11. Git & Repository Health
    await breathe();
    const gitResult = analyzeRepositoryHealth(files);
    addIssues(gitResult.issues);

    // 12. Project Statistics Aggregation
    await breathe();
    const statsResult = analyzeProjectStatistics(
      files,
      complexityResult.cyclomaticComplexity,
      complexityResult.cognitiveComplexity,
      complexityResult.maintainabilityIndex,
      isTest
    );

    statsResult.metrics.duplicateLinesCount = qualityResult.duplicateLinesCount;
    statsResult.metrics.duplicatePercentage = qualityResult.duplicatePercentage;
    statsResult.metrics.deadCodeInstances = qualityResult.deadCodeInstances;

    // 13. Scoring & AI Remediation Enrichment
    await breathe();

    for (const issue of allIssues) {
      issue.status = options.previousStatus?.(issue) ?? (isOnlyInTests(issue, isTest) ? 'IN_TESTS' : 'OPEN');
    }

    // Scores count every finding; only the list that is kept gets shortened
    const scores = calculateProjectScores(allIssues, {
      hasReadme: docResult.hasReadme,
      hasTests: testResult.hasTests,
      maintainabilityIndex: complexityResult.maintainabilityIndex,
      codeLines: statsResult.scoredLines,
    });
    const keptIssues = allIssues.length > MAX_FINDINGS ? [...allIssues].sort(byImportance).slice(0, MAX_FINDINGS) : allIssues;

    const notices: string[] = [];
    if (skippedCount > 0) {
      notices.push(`${skippedCount} ${skippedCount === 1 ? 'file was' : 'files were'} too large to check (over 1 MB).`);
    }
    if (keptIssues.length < allIssues.length) {
      notices.push(
        `This scan found ${allIssues.length.toLocaleString('en')} problems. Only the ${MAX_FINDINGS.toLocaleString('en')} most serious are listed.`
      );
    }

    // Enrich issues with remediation metadata from rule catalog
    for (const issue of keptIssues) {
      const rule = STANDARD_RULES[issue.ruleId];
      if (rule && !issue.remediation) {
        issue.remediation = {
          title: issue.title,
          severity: issue.severity,
          summary: rule.description,
          whyItMatters: rule.explanation,
          businessImpact: rule.impact,
          recommendedFix: rule.recommendation,
          vulnerableExample: issue.location.snippet || 'Vulnerable code snippet',
          diffPatch: `--- a/${issue.location.filePath}\n+++ b/${issue.location.filePath}\n@@ -${issue.location.startLine},1 +${issue.location.startLine},1 @@\n- ${issue.location.snippet || '// vulnerable'}\n+ // Recommended Secure Replacement\n+ ${rule.recommendation}`,
          estimatedEffort: rule.effort || '20 minutes',
          references: [rule.cwe ? `https://cwe.mitre.org/data/definitions/${rule.cwe.replace('CWE-', '')}.html` : 'https://owasp.org'],
        };
      }
    }

    const durationMs = Date.now() - startTime;

    return {
      id: scanId,
      projectId: options.projectId,
      scanDate: new Date().toISOString(),
      durationMs,
      status: 'COMPLETED',
      scores,
      metrics: statsResult.metrics,
      languages: statsResult.languages,
      issues: keptIssues,
      notices,
      dependencies: depResult.dependencies,
      architecture: archResult.architecture,
      apiEndpoints: apiResult.endpoints,
      databaseModels: dbResult.models,
      dockerIssuesCount,
      k8sIssuesCount,
    };
  }
}
