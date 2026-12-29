import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ProjectScanner } from '../src';

const deepLines = async (content: string, path = 'a.ts') =>
  (await new ProjectScanner().runScan([{ path, content, size: content.length }], { projectId: 'p' })).issues
    .filter((i) => i.ruleId === 'QUAL-DEEPNEST-001')
    .map((i) => i.location.startLine);
const nest = (openers: string[]) => [...openers, 'x();', ...openers.map(() => '}')].join('\n');

test('only conditions and loops add to the nesting', async () => {
  assert.deepEqual(await deepLines(nest(['class A {', 'run() {', 'try {', 'items.map((i) => {', 'const o = {', 'if (a) {', 'for (const b of c) {'])), []);
  assert.deepEqual(await deepLines(nest(['function f() {', 'if (a) {', 'for (;;) {', 'while (b) {', 'if (c) {'])), []);
  assert.deepEqual(await deepLines(nest(['function f() {', 'if (a) {', 'for (;;) {', 'while (b) {', 'if (c) {', 'if (d) {'])), [6]);
});

test('else if chains and conditions without braces stay flat', async () => {
  const chain = ['if (a) {', ...Array.from({ length: 8 }, () => '} else if (b) {'), '} else {', '}'].join('\n');
  assert.deepEqual(await deepLines(chain), []);
  assert.deepEqual(await deepLines(Array.from({ length: 8 }, () => 'if (a) return;').join('\n') + '\nfoo({ a: { b: 1 } });'), []);
});

test('go and python blocks are followed too', async () => {
  const go = ['func f() {', 'for i := 0; i < n; i++ {', 'if a {', 'for _, b := range c {', 'switch d {', 'default:', 'if e {'];
  assert.deepEqual(await deepLines([...go, ...go.map(() => '}')].join('\n'), 'a.go'), [7]);

  const python = (n: number) => Array.from({ length: n }, (_, i) => `${'    '.repeat(i)}if a${i}:`).join('\n') + `\n${'    '.repeat(n)}x()\n`;
  assert.deepEqual(await deepLines(python(4), 'a.py'), []);
  assert.deepEqual(await deepLines(python(5), 'a.py'), [5]);
});
