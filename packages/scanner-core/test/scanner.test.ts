import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ProjectScanner } from '../src';
import { isVersionAffected, minimumNpmVersion, minimumPipVersion } from '../src/versions';

const scan = (files: Record<string, string | object>) =>
  new ProjectScanner().runScan(
    Object.entries(files).map(([path, value]) => {
      const content = typeof value === 'string' ? value : JSON.stringify(value);
      return { path, content, size: content.length };
    }),
    { projectId: 'p' }
  );
const cves = async (files: Parameters<typeof scan>[0]) =>
  (await scan(files)).dependencies.flatMap((d) => d.vulnerabilities.map((v) => v.cve)).sort();

test('versions are compared numerically within ranges', () => {
  const lodash = [{ fixed: '4.17.21' }];
  assert.equal(isVersionAffected('4.17.9', lodash), true);
  assert.equal(isVersionAffected('4.17.21-rc.1', lodash), true);
  assert.equal(isVersionAffected('4.17.21', lodash), false);
  assert.equal(isVersionAffected('unknown', lodash), false);

  const django = [
    { introduced: '3.2a1', fixed: '3.2.14' },
    { introduced: '4.0a1', fixed: '4.0.6' },
  ];
  assert.deepEqual(
    ['2.2', '3.2rc1', '3.2.13', '3.2.14', '4.0', '4.0.6'].map((v) => isVersionAffected(v, django)),
    [false, true, true, false, true, false]
  );
});

test('open-ended ranges do not name a version', () => {
  assert.deepEqual(['^8.5.1', '~1.2', '^7 || ^8.1', '>=1.0.0', '*', 'workspace:*'].map(minimumNpmVersion), ['8.5.1', '1.2', '8.1', null, null, null]);
  assert.deepEqual(['==3.2.1', '~=3.2', '<=2.19', '>=2.0,<3', ''].map(minimumPipVersion), ['3.2.1', '3.2', '2.19', null, null]);
});

test('only vulnerable versions are reported', async () => {
  assert.deepEqual(await cves({ 'package.json': { dependencies: { jsonwebtoken: '^9.0.3', lodash: '4.17.21' } } }), []);
  assert.deepEqual(await cves({ 'package.json': { dependencies: { lodash: '^4.17.4' } } }), ['CVE-2021-23337']);
  assert.deepEqual(await cves({ 'requirements.txt': 'Django==3.2.10\nrequests[security]==2.31.0' }), ['CVE-2022-34265']);
});

test('the lockfile version wins over the declared range', async () => {
  const lock = (version: string) => ({ packages: { 'node_modules/lodash': { version } } });
  assert.deepEqual(await cves({ 'web/package.json': { dependencies: { lodash: '^4.17.4' } }, 'package-lock.json': lock('4.17.21') }), []);
  assert.deepEqual(await cves({ 'package.json': { dependencies: { lodash: '*' } }, 'package-lock.json': lock('4.17.4') }), ['CVE-2021-23337']);
});

test('the import graph contains real imports and cycles', async () => {
  const { architecture } = await scan({
    'src/a.ts': "import { b } from '../lib/b';\nimport { z } from './zz';\nimport { gone } from './missing';",
    'lib/b.ts': "import { a } from '../src/a.js';",
    'src/zz/index.ts': '',
    'src/zzz.ts': '',
  });
  assert.deepEqual(architecture.circularDependencies, [['src/a.ts', 'lib/b.ts', 'src/a.ts']]);
  assert.deepEqual([architecture.totalNodes, architecture.totalEdges], [4, 3]);
});

test('very long import chains do not overflow the stack', async () => {
  const files = Object.fromEntries(Array.from({ length: 10_000 }, (_, i) => [`m${i}.ts`, `import { x } from './m${i + 1}';`]));
  await scan(files);
});

test('metrics are counted from the code', async () => {
  const { metrics } = await scan({
    'a.ts': 'class A {}\ninterface I {}\nfunction f() {}\nconst g = () => 1;',
    'b.py': 'class B:\n    def m(self):\n        pass',
  });
  assert.deepEqual([metrics.classesCount, metrics.interfacesCount, metrics.functionsCount], [2, 1, 3]);
});

test('minified lines do not stall a scan', async () => {
  const start = Date.now();
  await scan({ 'a.js': 'SELECT ? case mysql:// const a=('.repeat(30_000) });
  assert.ok(Date.now() - start < 5000);
});
