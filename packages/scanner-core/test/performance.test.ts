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

test('javascript loops are still found', async () => {
  assert.deepEqual(await found('a.ts', ['for (const a of b) {', '  for (const c of d) {', '    for (const e of f) {', '      x();', '    }', '  }', '}']), ['NESTEDLOOP 1-3']);
});
