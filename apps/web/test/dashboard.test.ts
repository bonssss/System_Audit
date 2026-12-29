import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fakeDb, signInAs, users } from './helpers';
import { axisTicks, breakDown, buildTrend, countFindings, newestPerProject, ScanPoint } from '../src/lib/dashboard-stats';
import { GET } from '../src/app/api/statistics/route';

const scan = (id: string, projectId: string, score: number, urgent = 0, other = 0): ScanPoint => ({
  id,
  projectId,
  projectName: projectId,
  at: '2026-01-01T00:00:00.000Z',
  score,
  urgent,
  other,
});

test('the trend for all projects uses the newest scan of each one so far', () => {
  const trend = buildTrend([scan('1', 'a', 40, 3, 1), scan('2', 'b', 80, 0, 2), scan('3', 'a', 90, 0, 1)], '');
  assert.deepEqual(trend.map((p) => [p.score, p.urgent, p.other]), [[40, 3, 1], [60, 3, 3], [85, 0, 3]]);
});

test('the trend for one project only uses its own scans', () => {
  const trend = buildTrend([scan('1', 'a', 40), scan('2', 'b', 80), scan('3', 'a', 90)], 'a');
  assert.deepEqual(trend.map((p) => [p.number, p.score]), [[1, 40], [2, 90]]);
});

test('findings marked as not a problem are not counted, fixed ones are', () => {
  const found = countFindings([
    { scanId: '1', severity: 'CRITICAL', status: 'OPEN', count: 2 },
    { scanId: '1', severity: 'HIGH', status: 'RESOLVED', count: 1 },
    { scanId: '1', severity: 'HIGH', status: 'FALSE_POSITIVE', count: 5 },
    { scanId: '1', severity: 'LOW', status: 'OPEN', count: 4 },
    { scanId: '1', severity: 'CRITICAL', status: 'IN_TESTS', count: 7 },
  ]);
  assert.deepEqual(found.get('1'), { urgent: 3, other: 4 });
});

test('open problems are split by risk, area and check', () => {
  const { severities, areas, checks } = breakDown([
    { ruleId: 'SEC-SQLI-001', severity: 'CRITICAL', count: 2 },
    { ruleId: 'DOCK-TAG-001', severity: 'MEDIUM', count: 3 },
    { ruleId: 'NEW-RULE', severity: 'LOW', count: 1 },
  ]);
  assert.deepEqual(severities.map((s) => s.count), [2, 0, 3, 1, 0]);
  assert.deepEqual(areas, [
    { name: 'Docker and Kubernetes', urgent: 0, other: 3 },
    { name: 'Security', urgent: 2, other: 0 },
    { name: 'Something else', urgent: 0, other: 1 },
  ]);
  assert.equal(checks[0].title, 'Docker image has no fixed version');
});

test('axis steps are round, whole and reach the largest value', () => {
  for (const max of [0, 1, 3, 7, 38, 99, 100, 1234]) {
    const ticks = axisTicks(max);
    assert.ok(ticks.at(-1)! >= max && ticks.length <= 6 && ticks.every(Number.isInteger), `${max}: ${ticks}`);
  }
  assert.deepEqual(newestPerProject([scan('1', 'a', 1), scan('2', 'a', 2)]).map((s) => s.id), ['2']);
});

test('dashboard numbers need a login and only cover your own projects', async () => {
  await signInAs(null);
  assert.equal((await GET()).status, 401);

  await signInAs(users.admin);
  const asked: any[] = [];
  const row = { id: 's1', projectId: 'p', createdAt: new Date(0), overallScore: 70, securityScore: 50, qualityScore: 90, perfScore: 90, archScore: 90, maintainabilityScore: 90, docScore: 90, testScore: 90, project: { name: 'Shop' } };
  fakeDb.scan = { findMany: async ({ where }: any) => (asked.push(where), [row]) };
  fakeDb.issue = {
    groupBy: async ({ by, where }: any) => {
      asked.push(where.scan ?? where);
      return by.includes('scanId')
        ? [
            { scanId: 's1', severity: 'CRITICAL', status: 'OPEN', _count: { _all: 1 } },
            { scanId: 's1', severity: 'LOW', status: 'RESOLVED', _count: { _all: 2 } },
          ]
        : [{ ruleId: 'SEC-SQLI-001', severity: 'CRITICAL', _count: { _all: 1 } }];
    },
  };
  fakeDb.languageMetric = { groupBy: async ({ where }: any) => (asked.push(where), [{ language: 'TypeScript', _sum: { linesOfCode: 10 } }]) };

  const { data } = await (await GET()).json();
  for (const where of asked) assert.ok(where.project?.userId === 'admin' || where.scanId?.in?.join() === 's1', JSON.stringify(where));
  assert.equal(data.dealtWith, 2);
  assert.deepEqual(data.scores[0], { name: 'Security', value: 50 });
  assert.deepEqual([data.scans[0].urgent, data.scans[0].other], [1, 2]);
});
