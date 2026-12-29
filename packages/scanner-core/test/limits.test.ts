import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ProjectScanner } from '../src/index';

const scan = (content: string, path = 'a.ts') => new ProjectScanner().runScan([{ path, content, size: content.length }], { projectId: 'p' });

test('a file with a huge number of findings does not crash the scan', async () => {
  // Each line is a finding; spreading a list this long overflowed the call stack
  const result = await scan('let a = 1;\neval(x)\n'.repeat(45_000));
  assert.equal(result.issues.length, 5_000);
  assert.ok(result.issues.every((i) => i.severity === 'CRITICAL'), 'the most serious ones are kept');
  assert.match(result.notices!.join(), /Only the 5,000 most serious/);
});

test('files over 1 MB are skipped, and the scan says so', async () => {
  const result = await scan('eval(x);\n'.repeat(120_000));
  assert.ok(!result.issues.some((i) => i.ruleId.startsWith('SEC-')));
  assert.match(result.notices!.join(), /1 file was too large/);
});

test('dependencies are read from large manifests too', async () => {
  const manifest = JSON.stringify({ dependencies: { lodash: '4.17.0' }, padding: 'x'.repeat(1_100_000) });
  assert.equal((await scan(manifest, 'package.json')).dependencies.length, 1);
});
