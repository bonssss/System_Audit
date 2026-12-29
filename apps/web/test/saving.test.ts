import { fakeDb, signInAs } from './helpers';
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { executeProjectScan } from '../src/lib/scanner-service';

const CODE = 'const h = createHash("md5");\neval(input);\n';
let previous: any;
let saved: any[];
let updates: any[];

beforeEach(async () => {
  await signInAs(null);
  previous = null;
  saved = [];
  updates = [];
  const ok = async () => ({});
  fakeDb.scan = {
    create: async () => ({ id: 's' }),
    findFirst: async () => previous,
    update: async ({ data }: any) => updates.push(data),
  };
  fakeDb.issue = { createMany: async ({ data }: any) => saved.push(...data) };
  fakeDb.project = { update: ok };
  fakeDb.statistics = { create: ok };
  fakeDb.report = { create: ok };
  for (const table of ['languageMetric', 'dependency', 'fileRecord']) fakeDb[table] = { createMany: ok };
});

const scan = (content: string) => executeProjectScan('p', [{ path: 'a.ts', content, size: content.length }]);
const statusOf = (ruleId: string) => saved.find((i) => i.ruleId === ruleId)?.status;

test('"Not a problem" carries over to the next scan, even when the line moves', async () => {
  await scan(CODE);
  assert.equal(statusOf('SEC-CMDI-001'), 'OPEN');
  previous = { issues: saved.filter((i) => i.ruleId === 'SEC-CMDI-001').map((i) => ({ ...i, status: 'FALSE_POSITIVE' })) };
  saved = [];

  await scan(`// a new first line\n${CODE}`);
  assert.equal(statusOf('SEC-CMDI-001'), 'FALSE_POSITIVE');
  assert.equal(statusOf('SEC-CRYPTO-001'), 'OPEN');
});

test('a dismissed false alarm no longer lowers the score', async () => {
  const before = await scan('eval(input);\n');
  assert.ok(before.scores.overall <= 69, 'an open critical finding caps the score');
  previous = { issues: saved.filter((i) => i.ruleId === 'SEC-CMDI-001').map((i) => ({ ...i, status: 'FALSE_POSITIVE' })) };
  const after = await scan('eval(input);\n');
  assert.ok(after.scores.overall > 69, String(after.scores.overall));
  assert.equal(after.scores.security, 100);
});

test('a scan that cannot be saved is marked as failed without internal details', async () => {
  fakeDb.statistics.create = async () => {
    throw new Error('relation "Statistics" does not exist');
  };
  await assert.rejects(scan(CODE));
  assert.equal(updates.length, 1);
  assert.equal(updates[0].status, 'FAILED');
  assert.doesNotMatch(updates[0].errorMessage, /relation|Statistics/);
});
