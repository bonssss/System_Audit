import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ProjectScanner } from '../src';

const found = async (path: string, lines: string[]) => {
  const content = lines.join('\n');
  const { issues } = await new ProjectScanner().runScan([{ path, content, size: content.length }], { projectId: 'p' });
  return issues.filter((i) => /NESTEDLOOP|NPLUS1/.test(i.ruleId)).map((i) => `${i.ruleId.split('-')[1]} ${i.location.startLine}-${i.location.endLine}`);
};
const QUERY = 'db.execute("SELECT name FROM users WHERE id = 1")';

test('python loops after each other are not nested', async () => {
  assert.deepEqual(await found('a.py', Array.from({ length: 6 }, () => ['for a in b:', '    x(a)', '', 'y()']).flat()), []);
  assert.deepEqual(await found('a.py', ['def f():', '    """', '    for a in b', '    for c in d', '    for e in f', '    """', '    return [x for x in y]']), []);
});

test('python loops inside each other are', async () => {
  assert.deepEqual(await found('a.py', ['for a in b:', '    # note', '    for c, d in e:', '', '        while f:', '            x()']), ['NESTEDLOOP 1-5']);
});

test('python queries count only inside a loop', async () => {
  assert.deepEqual(await found('a.py', ['for a in b:', `    ${QUERY}`, '    x()', '', QUERY]), ['NPLUS1 2-2']);
  assert.deepEqual(await found('a.py', [`for a in ${QUERY}:`, '    x(a)']), []);
});

test('ruby and shell loops end, and text files have none', async () => {
  assert.deepEqual(await found('a.sh', Array.from({ length: 4 }, () => ['for a in b; do', '  x', 'done']).flat()), []);
  assert.deepEqual(await found('a.rst', Array.from({ length: 5 }, () => 'Wait for data in the queue.')), []);
});

test('loops next to each other are not nested', async () => {
  const lists = ['const a = [', ...Array.from({ length: 5 }, () => '  ...list.map((x) => x.id),'), '];'];
  assert.deepEqual(await found('a.ts', lists), []);
  assert.deepEqual(await found('a.ts', ['for (const a of b) {', '  if (a) { x(); }', '}', `await ${QUERY};`]), []);
});

test('queries inside a loop are found, on its first line they are not', async () => {
  const query = 'await prisma.user.findMany({ where: { id } })';
  assert.deepEqual(await found('a.ts', [`await Promise.all(ids.map(async (id) => ${query}));`]), ['NPLUS1 1-1']);
  assert.deepEqual(await found('a.ts', ['for (const id of ids) {', '  if (id) { x(); }', `  ${query};`, '}']), ['NPLUS1 3-3']);
  assert.deepEqual(await found('a.ts', [`for (const user of ${query}) {`, '  x(user);', '}']), []);
});

test('go loops are found', async () => {
  assert.deepEqual(await found('a.go', ['for i := 0; i < n; i++ {', '\tfor _, x := range y {', '\t\tfor z {', '\t\t}', '\t}', '}']), ['NESTEDLOOP 1-3']);
});

test('javascript loops are still found', async () => {
  assert.deepEqual(await found('a.ts', ['for (const a of b) {', '  for (const c of d) {', '    for (const e of f) {', '      x();', '    }', '  }', '}']), ['NESTEDLOOP 1-3']);
});
