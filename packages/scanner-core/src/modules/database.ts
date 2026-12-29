import { DatabaseModel, ScanIssue } from '@ai-scanner/shared';
import { ProjectFileEntry } from './statistics';

export interface DatabaseAnalysisResult {
  models: DatabaseModel[];
  issues: ScanIssue[];
}

/** Counts column definitions, assuming the usual one-per-line layout up to the closing parenthesis */
function countSqlColumns(lines: string[], createTableIndex: number): number {
  let count = 0;
  for (let i = createTableIndex + 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (line.startsWith(')')) break;
    if (/^["`[]?\w+["`\]]?\s+\w+/.test(line) && !/^(?:PRIMARY|FOREIGN|UNIQUE|CONSTRAINT|CHECK|KEY|INDEX|EXCLUDE)\b/i.test(line)) {
      count++;
    }
  }
  return count;
}

/** Whether the Prisma model around the given line has a relation that uses this field first */
function isRelationField(lines: string[], index: number, fieldName: string): boolean {
  let start = index;
  while (start > 0 && !lines[start].trim().startsWith('model ')) start--;
  for (let i = start; i < lines.length && lines[i].trim() !== '}'; i++) {
    if (lines[i].match(/@relation\(.*?fields:\s*\[\s*(\w+)/)?.[1] === fieldName) return true;
  }
  return false;
}

export function analyzeDatabase(files: ProjectFileEntry[]): DatabaseAnalysisResult {
  const models: DatabaseModel[] = [];
  const issues: ScanIssue[] = [];

  for (const file of files) {
    const baseName = file.path.split(/[/\\]/).pop() || '';

    // 1. Prisma schema
    if (baseName.endsWith('.prisma')) {
      const lines = file.content.split(/\r?\n/);
      let currentModel: DatabaseModel | null = null;
      let foreignKeys: { fieldName: string; line: string; lineNum: number }[] = [];

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        const lineNum = i + 1;

        if (line.startsWith('model ')) {
          const modelName = line.split(/\s+/)[1];
          currentModel = {
            name: modelName,
            filePath: file.path,
            fieldsCount: 0,
            indexes: [],
            missingIndexes: [],
            relationships: [],
          };
          models.push(currentModel);
          foreignKeys = [];
          continue;
        }

        if (currentModel) {
          if (line === '}') {
            // Checked at the end of the model, because @@index lines come after the fields
            for (const { fieldName, line: snippet, lineNum: fieldLine } of foreignKeys) {
              // An index on several fields also serves lookups by its first one
              const isIndexed = currentModel.indexes.some((index) => index.match(/\(\s*(?:fields:\s*)?\[\s*(\w+)/)?.[1] === fieldName);
              if (isIndexed) continue;
              currentModel.missingIndexes.push(fieldName);
              issues.push({
                id: `db-noidx-${currentModel.name}-${fieldName}`,
                ruleId: 'DB-INDEX-001',
                title: `Missing Database Index on Foreign Key \`${currentModel.name}.${fieldName}\``,
                description: `Foreign key column \`${fieldName}\` in model \`${currentModel.name}\` lacks an explicit index, degrading JOIN and filter performance.`,
                category: 'DATABASE',
                severity: 'MEDIUM',
                location: { filePath: file.path, startLine: fieldLine, endLine: fieldLine, snippet },
                status: 'OPEN',
                createdAt: new Date().toISOString(),
              });
            }
            currentModel = null;
            continue;
          }

          if (line.startsWith('@@index') || line.startsWith('@@unique') || line.startsWith('@@id')) {
            currentModel.indexes.push(line);
          } else if (line && !line.startsWith('//') && !line.startsWith('@@')) {
            currentModel.fieldsCount++;
            const fieldName = line.split(/\s+/)[0];
            // Only fields used by a relation in this model, so that ids of other things are left alone
            if (!/@(?:id|unique)\b/.test(line) && isRelationField(lines, i, fieldName)) {
              foreignKeys.push({ fieldName, line, lineNum });
            }
          }
        }
      }
    }

    // 2. Raw SQL migrations or schema files
    if (baseName.endsWith('.sql')) {
      const lines = file.content.split(/\r?\n/);
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const lineNum = i + 1;
        const match = line.match(/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([a-zA-Z0-9_"`]+)/i);
        if (match) {
          models.push({
            name: match[1].replace(/[`"]/g, ''),
            filePath: file.path,
            fieldsCount: countSqlColumns(lines, i),
            indexes: [],
            missingIndexes: [],
            relationships: [],
          });
        }
      }
    }
  }

  return { models, issues };
}
