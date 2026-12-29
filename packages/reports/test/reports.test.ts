import assert from 'node:assert/strict';
import { test } from 'node:test';
import { generateCsvReport, generateInteractiveHtmlReport, generatePrintablePdfHtml } from '../src';

const HOSTILE = '"><script>alert(1)</script>';
const scan = (issues: object[]): any => ({
  id: HOSTILE, scanDate: '2026-01-01T00:00:00Z', durationMs: 1,
  scores: { overall: 0, grade: HOSTILE }, metrics: { totalFiles: 1 }, languages: [{ language: HOSTILE }], issues,
});
const issue = (over: object = {}) => ({
  id: 'i', ruleId: 'r', title: 'title', description: 'd', severity: 'LOW', category: 'c', status: 'OPEN',
  location: { filePath: 'a.ts', startLine: 1 }, ...over,
});

test('hostile text is escaped in HTML and PDF reports', () => {
  const data = scan([issue({
    title: HOSTILE, description: HOSTILE, category: HOSTILE, cwe: HOSTILE,
    location: { filePath: HOSTILE, startLine: 1 }, remediation: { recommendedFix: HOSTILE, diffPatch: HOSTILE },
  })]);
  for (const generate of [generateInteractiveHtmlReport, generatePrintablePdfHtml]) {
    const html = generate(data, HOSTILE);
    assert.ok(!html.includes('<script>alert'));
    assert.ok(html.includes('&lt;script&gt;alert(1)'));
  }
});

test('CSV cells cannot start a formula', () => {
  const csv = generateCsvReport(scan([issue({ title: '=HYPERLINK("x")', location: { filePath: '@cmd', startLine: 1 } })]));
  assert.ok(csv.includes(`"'=HYPERLINK(""x"")"`));
  assert.ok(csv.includes(`"'@cmd"`));
});

test('findings in test files are left out of HTML and PDF, but not of CSV', () => {
  const data = scan([issue({ title: 'counted' }), issue({ title: 'only-in-tests', status: 'IN_TESTS' })]);
  for (const generate of [generateInteractiveHtmlReport, generatePrintablePdfHtml]) {
    const html = generate(data);
    assert.ok(html.includes('counted') && !html.includes('only-in-tests') && html.includes('1 more in test files'));
  }
  assert.ok(generateCsvReport(data).includes('only-in-tests'));
});

test('the PDF table keeps the most severe findings', () => {
  const issues = [...Array.from({ length: 40 }, () => issue()), issue({ title: 'worst', severity: 'CRITICAL' })];
  assert.ok(generatePrintablePdfHtml(scan(issues)).includes('worst'));
});
