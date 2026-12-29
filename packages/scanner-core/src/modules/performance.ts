import { ScanIssue, SourceText } from '@ai-scanner/shared';
import { findLoops, Loop } from './loops';
import { ProjectFileEntry } from './statistics';

export interface PerformanceAnalysisResult {
  issues: ScanIssue[];
}

// Data and text, where words such as "for" and "while" mean nothing
const NOT_CODE = /\.(?:json|lock|mdx?|rst|txt|adoc)$/i;

const QUERY = /\b(await\s+.*\.(?:find|findOne|findMany|query|select|get|fetch|exec)|db\..*\.find|SELECT\s+.*FROM)\b/i;
const BLOCKING_CALL = /\b(fs\.readFileSync|fs\.writeFileSync|fs\.existsSync|time\.sleep|Thread\.sleep|execSync)\b/;
const WHOLE_TABLE = /\b(?:SELECT\s+\*\s+FROM|prisma\.[a-zA-Z]+\.findMany\(\s*\)|User\.find\(\s*\))\b/i;

export function analyzePerformance(files: ProjectFileEntry[]): PerformanceAnalysisResult {
  const issues: ScanIssue[] = [];

  for (const file of files) {
    if (NOT_CODE.test(file.path)) continue;

    const lines = file.content.split(/\r?\n/);
    const source = new SourceText(file.content, file.path);
    const { loops, isInLoop } = findLoops(source, lines.length, file.path);

    // 1. Loops nested in each other
    const deepest = new Map<number, Loop>(); // by the line of the outermost loop, to report every group once
    for (const loop of loops) {
      if (loop.depth >= 3 && loop.depth > (deepest.get(loop.outermost)?.depth ?? 0)) deepest.set(loop.outermost, loop);
    }
    for (const { line, depth, outermost } of deepest.values()) {
      issues.push({
        id: `perf-nestedloop-${file.path}-${line}-${depth}`,
        ruleId: 'PERF-NESTEDLOOP-001',
        title: `Deeply Nested Loop Anti-Pattern (O(n^${depth}))`,
        description: `Loop nesting depth ${depth} found. High polynomial complexity can cause severe performance degradation on large datasets.`,
        category: 'PERFORMANCE',
        // Three levels are common when reading nested data, such as files, lines and words
        severity: depth > 3 ? 'HIGH' : 'MEDIUM',
        location: { filePath: file.path, startLine: outermost, endLine: line, snippet: lines[line - 1].trim() },
        status: 'OPEN',
        createdAt: new Date().toISOString(),
      });
    }

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const lineNum = i + 1;
      const trimmed = line.trim();

      // 2. N+1 Query in Loop
      // Where the query itself is, as "await" can come before the loop: await Promise.all(ids.map(…))
      const query = QUERY.exec(line);
      const queryEnd = query ? query.index + query[0].length - 1 : 0;
      if (query && isInLoop(i, queryEnd) && !source.isComment(i, queryEnd)) {
        issues.push({
          id: `perf-nplus1-${file.path}-${lineNum}`,
          ruleId: 'PERF-NPLUS1-001',
          title: 'N+1 Database Query Pattern in Loop',
          description: 'Database query executed inside a loop. This generates N individual database roundtrips instead of a batched join.',
          category: 'PERFORMANCE',
          severity: 'HIGH',
          location: { filePath: file.path, startLine: lineNum, endLine: lineNum, snippet: trimmed },
          status: 'OPEN',
          createdAt: new Date().toISOString(),
        });
      }

      // 3. Blocking synchronous I/O
      if (
        source.matchesCode(i, line, BLOCKING_CALL) &&
        !file.path.includes('test') &&
        !file.path.includes('spec') &&
        !file.path.includes('script')
      ) {
        issues.push({
          id: `perf-syncio-${file.path}-${lineNum}`,
          ruleId: 'PERF-SYNCIO-001',
          title: 'Blocking Synchronous Call on Runtime Thread',
          description: `Call to synchronous API \`${trimmed.split('(')[0]}\` blocks the runtime event loop for all concurrent requests.`,
          category: 'PERFORMANCE',
          severity: 'HIGH',
          location: { filePath: file.path, startLine: lineNum, endLine: lineNum, snippet: trimmed },
          status: 'OPEN',
          createdAt: new Date().toISOString(),
        });
      }

      // 4. Missing query limit / Unbounded fetch
      if (
        WHOLE_TABLE.test(line) &&
        !source.isComment(i, line.search(WHOLE_TABLE)) &&
        !line.includes('limit') &&
        !line.includes('take') &&
        !line.includes('WHERE') &&
        !line.includes('where')
      ) {
        issues.push({
          id: `perf-unbounded-${file.path}-${lineNum}`,
          ruleId: 'PERF-UNBOUND-001',
          title: 'Unbounded Table Query Without LIMIT / Pagination',
          description: 'Executing database query across full table without pagination or limit clause can cause out-of-memory crashes.',
          category: 'PERFORMANCE',
          severity: 'MEDIUM',
          location: { filePath: file.path, startLine: lineNum, endLine: lineNum, snippet: trimmed },
          status: 'OPEN',
          createdAt: new Date().toISOString(),
        });
      }
    }
  }

  return { issues };
}
