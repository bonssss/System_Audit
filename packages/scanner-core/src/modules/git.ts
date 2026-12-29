import { ScanIssue } from '@ai-scanner/shared';
import { ProjectFileEntry } from './statistics';

export interface GitAnalysisResult {
  issues: ScanIssue[];
}

export function analyzeRepositoryHealth(files: ProjectFileEntry[]): GitAnalysisResult {
  const issues: ScanIssue[] = [];

  // Check if .gitignore exists
  const hasGitignore = files.some((f) => f.path.endsWith('.gitignore'));
  if (!hasGitignore) {
    issues.push({
      id: 'git-no-gitignore',
      ruleId: 'GIT-IGNORE-001',
      title: 'Missing .gitignore Configuration File',
      description: 'Repository lacks a .gitignore file, risking accidental commits of node_modules, build artifacts, or secrets.',
      category: 'GIT',
      severity: 'MEDIUM',
      location: { filePath: '.gitignore', startLine: 1, endLine: 1 },
      status: 'OPEN',
      createdAt: new Date().toISOString(),
    });
  }

  return { issues };
}
