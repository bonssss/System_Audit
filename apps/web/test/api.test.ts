import assert from 'node:assert/strict';
import { test } from 'node:test';
import { safeRedirect } from '../src/lib/api';
import { listChecks } from '../src/lib/finding-text';

test('sign-in only redirects within this site', () => {
  assert.equal(safeRedirect('/scans/abc?tab=1'), '/scans/abc?tab=1');
  for (const bad of [null, '', 'https://evil.test', '//evil.test', '/\\evil.test', '/\t/evil.test', '/.//evil.test', '/x/..//evil.test', 'javascript:alert(1)']) {
    assert.equal(safeRedirect(bad), '/dashboard', String(bad));
  }
});

test('every check is listed once with complete wording', () => {
  const checks = listChecks().flatMap((area) => area.checks);
  assert.ok(checks.length > 30);
  assert.equal(new Set(checks.map((c) => c.id)).size, checks.length);
  for (const { id, title, why, fix } of checks) {
    for (const text of [title, why, fix]) assert.ok(text && !/^undefined|: $|^\W/.test(text), `${id}: "${text}"`);
  }
});
