import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ProjectScanner } from '../src';

const scan = (files: Record<string, string>) =>
  new ProjectScanner().runScan(
    Object.entries(files).map(([path, content]) => ({ path, content, size: content.length })),
    { projectId: 'p' }
  );
const BRANCHES = Array.from({ length: 12 }, (_, i) => `  if (x === ${i}) y();`).join('\n');
const complicated = async (content: string, path = 'a.ts') =>
  (await scan({ [path]: content })).issues
    .filter((i) => i.ruleId === 'QUAL-LONGMETHOD-001')
    .map((i) => `${i.title.match(/`(.+)`/)![1]} ${i.location.startLine}-${i.location.endLine}`);

test('findings in test files are listed but do not lower the score', async () => {
  const app = { 'README.md': '# a', '.gitignore': 'x', 'src/a.ts': 'export const a = 1;\n' };
  const clean = await scan({ ...app, 'src/a.test.ts': '' });
  const bad = await scan({ ...app, 'src/a.test.ts': 'eval(input);\n' });
  assert.equal(bad.issues.find((i) => i.ruleId === 'SEC-CMDI-001')?.status, 'IN_TESTS');
  assert.equal(bad.scores.overall, clean.scores.overall);

  const inApp = await scan({ ...app, 'src/b.ts': 'eval(input);\n' });
  assert.equal(inApp.issues.find((i) => i.ruleId === 'SEC-CMDI-001')?.status, 'OPEN');
  assert.ok(inApp.scores.overall <= 69);
});

test('real keys and skipped tests count in test files too', async () => {
  const key = ['AKIA', 'QWERTYUIOP123456'].join('');
  const { issues } = await scan({ 'src/a.ts': '', 'src/a.test.ts': `const k = '${key}';\nit.skip('x', () => {});\n` });
  for (const id of ['SEC-SECRET-001', 'TEST-SKIP-001']) assert.equal(issues.find((i) => i.ruleId === id)?.status, 'OPEN', id);
});

test('a project whose only folder is called test is not all tests', async () => {
  const { issues } = await scan({ 'test/a.ts': 'eval(input);\n', 'test/b.ts': '' });
  assert.equal(issues.find((i) => i.ruleId === 'SEC-CMDI-001')?.status, 'OPEN');
});

test('a short function is not blamed for the code after it', async () => {
  const shorts = [
    'function short(a: string): boolean {\n  return !a;\n}',
    'const short = (a: number) => a + 1;',
    'const short = (a: number) => a + 1',
    'const short = (a: number) =>\n  a + 1;',
    'function short({ a }: { a: string }): { b: string } {\n  return { b: a };\n}',
    'const short = (a: string) => {\n  return a.replace(/[{(\'"]/g, "{");\n};',
  ];
  for (const short of shorts) {
    const start = short.split('\n').length + 1;
    assert.deepEqual(await complicated(`${short}\nfunction long(x: number) {\n${BRANCHES}\n}\n`), [`long ${start}-${start + 13}`], short);
  }
});

test('finding the end of functions stays fast on awkward lines', async () => {
  const line = 'public /[/['.repeat(440) + '\n';
  const start = Date.now();
  await scan({ 'a.ts': line.repeat(200) });
  assert.ok(Date.now() - start < 5_000, `${Date.now() - start} ms`);
});

test('python functions end where the indentation does', async () => {
  const branches = Array.from({ length: 12 }, () => '    if (x): y()').join('\n');
  const code = `def short(\n    a,\n):\n    return a\n\ndef long(x):\n${branches}\n\nprint(1)\n`;
  assert.deepEqual(await complicated(code, 'a.py'), ['long 6-18']);
});
