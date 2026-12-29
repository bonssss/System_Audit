import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculateProjectScores, compareSeverity, IssueCategory, ScanIssue, Severity } from '../src';

const issue = (category: IssueCategory, severity: Severity, status: ScanIssue['status'] = 'OPEN'): ScanIssue => ({
  id: 'i', ruleId: 'r', title: 't', description: 'd', category, severity, status,
  location: { filePath: 'a', startLine: 1, endLine: 1 }, createdAt: '',
});
const good = { hasReadme: true, hasTests: true, maintainabilityIndex: 100 };

test('every category lowers the overall score', () => {
  const clean = calculateProjectScores([], good).overall;
  const categories: IssueCategory[] = [
    'SECURITY', 'CODE_QUALITY', 'COMPLEXITY', 'DEPENDENCY', 'PERFORMANCE', 'ARCHITECTURE', 'API',
    'DATABASE', 'TESTS', 'DOCUMENTATION', 'DOCKER', 'KUBERNETES', 'GIT',
  ];
  for (const category of categories) {
    const issues = Array.from({ length: 5 }, () => issue(category, 'HIGH'));
    assert.ok(calculateProjectScores(issues, good).overall < clean, category);
  }
});

test('an open critical finding caps the grade at C', () => {
  assert.equal(calculateProjectScores([issue('DEPENDENCY', 'CRITICAL')], good).grade, 'C');
  assert.notEqual(calculateProjectScores([issue('DEPENDENCY', 'CRITICAL', 'FALSE_POSITIVE')], good).grade, 'C');
});

test('small flaws count per 1,000 lines of code, security holes do not', () => {
  const score = (codeLines: number, category: IssueCategory) =>
    calculateProjectScores(Array.from({ length: 10 }, () => issue(category, 'MEDIUM')), { ...good, codeLines });
  assert.deepEqual([0, 200, 1000, 5000].map((n) => score(n, 'CODE_QUALITY').quality), [50, 50, 50, 90]);
  assert.deepEqual([0, 200, 1000, 5000].map((n) => score(n, 'SECURITY').security), [50, 50, 50, 50]);
});

test('scores can reach 0', () => {
  assert.equal(calculateProjectScores(Array.from({ length: 5 }, () => issue('SECURITY', 'CRITICAL')), good).security, 0);
});

test('severities sort from critical to info', () => {
  const sorted = (['INFO', 'MEDIUM', 'CRITICAL', 'LOW', 'HIGH'] as const).map((severity) => ({ severity })).sort(compareSeverity);
  assert.deepEqual(sorted.map((s) => s.severity), ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFO']);
});
