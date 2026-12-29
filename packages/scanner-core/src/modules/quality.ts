import { detectLanguageFromFilename, ScanIssue, SourceText } from '@ai-scanner/shared';
import { ProjectFileEntry } from './statistics';
import { parseFileStructure } from '@ai-scanner/parser';

export interface QualityAnalysisResult {
  issues: ScanIssue[];
  duplicateLinesCount: number;
  duplicatePercentage: number;
  deadCodeInstances: number;
}

/**
 * Returns the index of the statement made unreachable by a return or throw on the given
 * line, or null. A statement continued on later lines does not count as finished.
 */
function findUnreachableLine(lines: string[], index: number): number | null {
  const statement = lines[index].trim().replace(/\s*(?:\/\/|#).*$/, '');
  if (!/^(?:return|throw|raise)\b/.test(statement)) return null;

  const opened = (statement.match(/[([{]/g) || []).length;
  const closed = (statement.match(/[)\]}]/g) || []).length;
  const hasOpenTemplate = (statement.match(/`/g) || []).length % 2 === 1;
  if (opened !== closed || hasOpenTemplate || /[-,+*/%&|?:=<>.\\]$/.test(statement)) return null;

  let next = index + 1;
  while (next < lines.length && !lines[next].trim()) next++;
  if (next >= lines.length) return null;

  // At another indentation it belongs to a different block, such as after an if without braces
  const indentOf = (line: string) => line.match(/^\s*/)![0];
  if (indentOf(lines[next]) !== indentOf(lines[index])) return null;

  // Closing tokens, comments, continued expressions, other branches and hoisted functions
  const isReachable = /^(?:[)\]}.?:&|+*/,#<-]|(?:case|default|else|elif|except|catch|finally|end)\b|(?:async\s+)?function\b)/;
  return isReachable.test(lines[next].trim()) ? null : next;
}

const DUPLICATE_MIN_LINES = 6;
const DUPLICATE_MIN_CHARS = 50;

interface CodeBlock {
  path: string;
  startLine: number;
  endLine: number;
}

/** Finds repeated blocks, reporting each copy once at its full length. Blank and comment lines are ignored. */
function findDuplicateBlocks(files: ProjectFileEntry[]): { original: CodeBlock; copy: CodeBlock; lineCount: number }[] {
  type CodeLine = { text: string; number: number };
  const duplicates: { original: CodeBlock; copy: CodeBlock; lineCount: number }[] = [];
  const firstSeen = new Map<string, { path: string; code: CodeLine[]; index: number }>();

  const toBlock = (path: string, code: CodeLine[], start: number, length: number): CodeBlock => ({
    path,
    startLine: code[start].number,
    endLine: code[start + length - 1].number,
  });

  for (const file of files) {
    const code = file.content
      .split(/\r?\n/)
      .map((line, i) => ({ text: line.trim(), number: i + 1 }))
      .filter(({ text }) => text && !/^(?:\/\/|\/\*|\*)/.test(text));
    let reportedUntil = 0;

    for (let i = 0; i + DUPLICATE_MIN_LINES <= code.length; i++) {
      const key = code
        .slice(i, i + DUPLICATE_MIN_LINES)
        .map(({ text }) => text)
        .join('\n');
      if (key.length <= DUPLICATE_MIN_CHARS) continue;

      const original = firstSeen.get(key);
      if (!original) {
        firstSeen.set(key, { path: file.path, code, index: i });
        continue;
      }
      if (i < reportedUntil) continue;

      // Within one file, a block must not be compared with itself
      const maxLength = original.code === code ? i - original.index : Infinity;
      if (maxLength < DUPLICATE_MIN_LINES) continue;

      let length = DUPLICATE_MIN_LINES;
      while (
        length < maxLength &&
        i + length < code.length &&
        original.index + length < original.code.length &&
        code[i + length].text === original.code[original.index + length].text
      ) {
        length++;
      }

      duplicates.push({
        original: toBlock(original.path, original.code, original.index, length),
        copy: toBlock(file.path, code, i, length),
        lineCount: length,
      });
      reportedUntil = i + length;
    }
  }

  return duplicates;
}

// Everyone knows what 1000, 1024, 3600 and 86400 are for
const MAGIC_NUMBER = /(?:===|==|!==|!=|>|<|>=|<=|\+|-|\*|\/)\s*(?!(?:1000|1024|3600|86400)\b)[0-9]{4,9}\b/;

export function analyzeCodeQuality(files: ProjectFileEntry[]): QualityAnalysisResult {
  const issues: ScanIssue[] = [];
  let deadCodeInstances = 0;

  let totalComparedLines = 0;

  for (const file of files) {
    if (file.path.endsWith('.json') || file.path.endsWith('.lock') || file.path.endsWith('.md')) {
      continue;
    }

    const lines = file.content.split(/\r?\n/);
    totalComparedLines += lines.length;
    const structure = parseFileStructure(file.content, file.path);
    const isProgram = detectLanguageFromFilename(file.path)?.category === 'programming';
    let source: SourceText | undefined;
    const getSource = () => (source ??= new SourceText(file.content, file.path));

    // 1. Large Files & God Classes
    if (lines.length > 500) {
      issues.push({
        id: `qual-largefile-${file.path}`,
        ruleId: 'QUAL-GODCLASS-001',
        title: `Large File / Potential God Module (${lines.length} LOC)`,
        description: `File contains ${lines.length} lines of code, exceeding recommended maintainability threshold (500 LOC).`,
        category: 'CODE_QUALITY',
        severity: lines.length > 1000 ? 'HIGH' : 'MEDIUM',
        location: { filePath: file.path, startLine: 1, endLine: lines.length },
        status: 'OPEN',
        createdAt: new Date().toISOString(),
      });
    }

    for (const sym of structure.symbols) {
      if (sym.kind === 'class') {
        // God class check
        const classMethods = structure.symbols.filter((s) => s.kind === 'method' || s.kind === 'function');
        if (classMethods.length > 25) {
          issues.push({
            id: `qual-godclass-${sym.name}-${file.path}`,
            ruleId: 'QUAL-GODCLASS-001',
            title: `God Class Anti-Pattern in \`${sym.name}\``,
            description: `Class \`${sym.name}\` declares ${classMethods.length} methods, violating the Single Responsibility Principle.`,
            category: 'CODE_QUALITY',
            severity: 'HIGH',
            location: { filePath: file.path, startLine: sym.line, endLine: sym.line + 50 },
            status: 'OPEN',
            createdAt: new Date().toISOString(),
          });
        }
      }
    }

    // 2. Line-by-line quality rules
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const lineNum = i + 1;
      const trimmed = line.trim();

      // Dead code: statement directly after return/throw
      const unreachable = findUnreachableLine(lines, i);
      if (unreachable !== null && getSource().isCode(i, line.search(/\S/))) {
        deadCodeInstances++;
        issues.push({
          id: `qual-deadcode-${file.path}-${lineNum}`,
          ruleId: 'QUAL-DEADCODE-001',
          title: 'Unreachable Statement After Return / Throw',
          description: `Code following return or throw statement at line ${lineNum} is unreachable.`,
          category: 'CODE_QUALITY',
          severity: 'LOW',
          location: { filePath: file.path, startLine: unreachable + 1, endLine: unreachable + 1, snippet: lines[unreachable].trim() },
          status: 'OPEN',
          createdAt: new Date().toISOString(),
        });
      }

      // Magic numbers
      if (
        isProgram &&
        MAGIC_NUMBER.test(line) &&
        !line.includes('const') &&
        !line.includes('PORT') &&
        !line.includes('STATUS') &&
        !line.includes('//') &&
        getSource().matchesCode(i, line, MAGIC_NUMBER)
      ) {
        issues.push({
          id: `qual-magicnum-${file.path}-${lineNum}`,
          ruleId: 'QUAL-MAGICNUM-001',
          title: 'Hardcoded Magic Number',
          description: 'Unnamed numerical literal used in calculation or condition. Extract into a named constant.',
          category: 'CODE_QUALITY',
          severity: 'LOW',
          location: { filePath: file.path, startLine: lineNum, endLine: lineNum, snippet: trimmed },
          status: 'OPEN',
          createdAt: new Date().toISOString(),
        });
      }

      // Single-letter variable names outside loops
      if (
        /(?:const|let|var)\s+([a-z])\s*=\s*/.test(line) &&
        !line.includes('for (') &&
        !line.includes('for(') &&
        !line.includes('.map(') &&
        !line.includes('.reduce(') &&
        getSource().matchesCode(i, line, /(?:const|let|var)\s+[a-z]\s*=/)
      ) {
        issues.push({
          id: `qual-badname-${file.path}-${lineNum}`,
          ruleId: 'QUAL-BADNAME-001',
          title: 'Cryptic Single-Letter Variable Identifier',
          description: 'Single-letter variable name reduces readability and self-documenting code clarity.',
          category: 'CODE_QUALITY',
          severity: 'INFO',
          location: { filePath: file.path, startLine: lineNum, endLine: lineNum, snippet: trimmed },
          status: 'OPEN',
          createdAt: new Date().toISOString(),
        });
      }
    }
  }

  const duplicates = findDuplicateBlocks(
    files.filter((f) => !f.path.endsWith('.json') && !f.path.endsWith('.lock') && !f.path.endsWith('.md'))
  );
  let duplicateLines = 0;
  for (const { original, copy, lineCount } of duplicates) {
    duplicateLines += lineCount;
    issues.push({
      id: `qual-dup-${copy.path}-${copy.startLine}`,
      ruleId: 'QUAL-DUP-001',
      title: `Duplicate Code Block Detected (${lineCount} lines)`,
      description: `This block repeats the code at \`${original.path}:${original.startLine}\`.`,
      category: 'CODE_QUALITY',
      severity: 'MEDIUM',
      location: { filePath: copy.path, startLine: copy.startLine, endLine: copy.endLine },
      status: 'OPEN',
      createdAt: new Date().toISOString(),
    });
  }

  const duplicatePercentage = totalComparedLines > 0 ? Math.min(100, Math.round((duplicateLines / totalComparedLines) * 100)) : 0;

  return {
    issues,
    duplicateLinesCount: duplicateLines,
    duplicatePercentage,
    deadCodeInstances,
  };
}
