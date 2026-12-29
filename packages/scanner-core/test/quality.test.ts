import assert from 'node:assert/strict';
import { test } from 'node:test';
import { analyzeCodeQuality } from '../src/modules/quality';

const file = (path: string, content: string) => ({ path, content, size: content.length });
const issuesOf = (rule: string, ...files: ReturnType<typeof file>[]) =>
  analyzeCodeQuality(files).issues.filter((i) => i.ruleId === rule);
const block = (count: number, name = 'step') => Array.from({ length: count }, (_, i) => `${name}${i}(firstArgument);`).join('\n');

test('a repeated block is one issue covering its full length', () => {
  const [issue, ...rest] = issuesOf('QUAL-DUP-001', file('a.ts', block(20)), file('b.ts', `start();\n\n${block(20)}`));
  assert.deepEqual(rest, []);
  assert.deepEqual([issue.location.filePath, issue.location.startLine, issue.location.endLine], ['b.ts', 3, 22]);
  assert.match(issue.description, /a\.ts:1/);
});

test('each extra copy is one issue, including within one file', () => {
  assert.equal(issuesOf('QUAL-DUP-001', file('a.ts', block(8)), file('b.ts', block(8)), file('c.ts', block(8))).length, 2);
  assert.equal(issuesOf('QUAL-DUP-001', file('a.ts', `${block(8)}\nmiddle();\n${block(8)}`)).length, 1);
});

test('separate duplicated blocks stay separate', () => {
  const a = file('a.ts', `${block(8, 'x')}\nonlyInA();\n${block(8, 'y')}`);
  const b = file('b.ts', `${block(8, 'x')}\nonlyInB();\n${block(8, 'y')}`);
  assert.equal(issuesOf('QUAL-DUP-001', a, b).length, 2);
});

test('short repeats and unique code are not duplicates', () => {
  assert.equal(issuesOf('QUAL-DUP-001', file('a.ts', block(5)), file('b.ts', block(5))).length, 0);
  assert.equal(issuesOf('QUAL-DUP-001', file('a.ts', `${block(9)}\n\n\n// note\n\n`)).length, 0);
});

test('reachable code after return is not dead code', () => {
  for (const code of [
    'return {\n  a: 1,\n};',
    'return (\n  <div />\n);',
    'return a &&\nb;',
    'return a\n.map(f)',
    'return `one\ntwo`;',
    'if (x)\n  return 1;\nnext();',
    'switch (x) {\n  case 1:\n    return 1;\n    default:\n}',
    'return helper();\n\nfunction helper() {}',
    'return 1;\n}',
  ]) {
    assert.equal(issuesOf('QUAL-DEADCODE-001', file('a.ts', code)).length, 0, code);
  }
  assert.equal(issuesOf('QUAL-DEADCODE-001', file('a.py', 'if x:\n    return 1\nelse:\n    return 2')).length, 0);
});

test('unreachable code is reported at its own line', () => {
  for (const [path, code, line] of [
    ['a.ts', '  return x;\n  next();', 2],
    ['a.ts', '  return x\n  next()', 2],
    ['a.ts', '  throw new Error("x"); // why\n\n  next();', 3],
    ['a.py', '    return x\n    next()', 2],
    ['a.py', '    raise ValueError("x")\n    next()', 2],
  ] as const) {
    assert.deepEqual(issuesOf('QUAL-DEADCODE-001', file(path, code)).map((i) => i.location.startLine), [line], code);
  }
});
