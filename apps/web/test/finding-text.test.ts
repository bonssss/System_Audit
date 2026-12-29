import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { ProjectScanner } from '@ai-scanner/scanner-core';
import { describeFinding, describeLocation, hasPlainText, scanHeadline } from '../src/lib/finding-text';

const finding = (over: object) => ({ ruleId: 'X', title: 'T', description: 'D', location: { filePath: 'a.ts', startLine: 3, endLine: 3 }, ...over });

test('every rule the scanner can report has plain wording', () => {
  const packages = join(__dirname, '../../../packages');
  const ids = new Set<string>();
  for (const dir of ['scanner-core/src/modules', 'security/src/detectors']) {
    for (const file of readdirSync(join(packages, dir))) {
      for (const [, id] of readFileSync(join(packages, dir, file), 'utf8').matchAll(/'([A-Z0-9]+-[A-Z0-9]+-\d{3})'/g)) ids.add(id);
    }
  }
  assert.ok(ids.size > 30, `found only ${ids.size} rules`);
  assert.deepEqual([...ids].filter((id) => !hasPlainText(id)), []);
});

test('wording picks up names and versions from real findings', async () => {
  const branches = Array.from({ length: 25 }, (_, i) => `  if (x === ${i}) { y += ${i}; }`).join('\n');
  const files = [
    { path: 'package.json', content: '{"dependencies":{"lodash":"4.17.19"}}' },
    { path: 'src/busy.ts', content: `export function busy(x: number) {\n  let y = 0;\n${branches}\n  return y;\n}\n` },
    { path: 'src/a.ts', content: "import { b } from './b';\nexport const a = () => b;\n" },
    { path: 'src/b.ts', content: "import { a } from './a';\nexport const b = () => a;\n" },
  ].map((f) => ({ ...f, size: f.content.length }));
  const { issues } = await new ProjectScanner().runScan(files, { projectId: 'p' });
  const text = (ruleId: string) => {
    const issue = issues.find((i) => i.ruleId === ruleId);
    assert.ok(issue, `${ruleId} was not reported`);
    return { ...describeFinding(issue), where: describeLocation(issue.location) };
  };

  const lodash = text('DEP-VULN-001');
  assert.equal(lodash.title, 'lodash has a known security problem (CVE-2021-23337)');
  assert.match(lodash.fix, /^Update to 4\.17\.21 or later/);
  assert.equal(lodash.where, 'package.json');
  assert.equal(text('QUAL-LONGMETHOD-001').title, 'busy has many branches');
  assert.match(text('ARCH-CIRCULAR-001').title, /in a circle: \w+\.ts → \w+\.ts → \w+\.ts$/);
  assert.equal(describeLocation({ filePath: 'root', startLine: 1, endLine: 1 }), 'Whole project');
});

test('JavaScript examples are only shown for JavaScript and TypeScript', () => {
  const at = (filePath: string) => describeFinding(finding({ ruleId: 'SEC-SQLI-001', location: { filePath, startLine: 1, endLine: 1 } }));
  assert.ok(at('a.tsx').example);
  assert.ok(at('a.mjs').example);
  assert.equal(at('a.py').example, undefined);
});

test('unknown rules keep the scanner’s own wording', () => {
  assert.equal(describeFinding(finding({ ruleId: 'constructor' })).title, 'T');
});

test('headline counts open findings only', () => {
  const issue = (severity: any, status: any = 'OPEN') => ({ severity, status });
  assert.equal(scanHeadline([]), 'No problems found');
  assert.equal(scanHeadline([issue('CRITICAL'), issue('CRITICAL'), issue('HIGH')]), 'Fix 2 critical problems before you ship');
  assert.equal(scanHeadline([issue('CRITICAL', 'RESOLVED'), issue('HIGH')]), 'Nothing critical, but 1 high-risk problem to fix');
  assert.equal(scanHeadline([issue('LOW')]), 'Nothing urgent to fix');
  assert.equal(scanHeadline([issue('HIGH', 'FALSE_POSITIVE')]), 'All findings dealt with');
  assert.equal(scanHeadline([issue('CRITICAL', 'IN_TESTS')]), 'No problems found outside the tests');
});
