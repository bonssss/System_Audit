import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { listChecks } from '../src/lib/finding-text';

const root = resolve(__dirname, '../../..');
const read = (path: string) => readFileSync(join(root, path), 'utf8');

test('every check is documented, and the documented number is right', () => {
  const ids = listChecks().flatMap((area) => area.checks.map((c) => c.id));
  const documented = [...read('docs/checks.md').matchAll(/^\| `([A-Z0-9]+-[A-Z0-9]+-\d+)`/gm)].map((m) => m[1]);
  assert.deepEqual(documented.sort(), ids.sort());
  for (const page of ['README.md', 'docs/checks.md']) assert.ok(read(page).includes(`${ids.length} kinds of`), page);
});

/** Heading anchors the way GitHub makes them */
const anchors = (markdown: string) =>
  [...markdown.matchAll(/^#+ (.+)$/gm)].map((m) => m[1].toLowerCase().replace(/[^\w\s-]/g, '').replace(/\s/g, '-'));

test('links between documentation pages work', () => {
  const pages = ['README.md', ...readdirSync(join(root, 'docs')).filter((f) => f.endsWith('.md')).map((f) => `docs/${f}`)];
  for (const page of pages) {
    for (const [, target] of read(page).matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^https?:/.test(target)) continue;
      const [path, anchor] = target.split('#');
      const file = path ? join(dirname(page), path) : page;
      assert.ok(existsSync(join(root, file)), `${page} links to ${target}`);
      if (anchor) assert.ok(anchors(read(file)).includes(anchor), `${page} links to ${target}`);
    }
  }
});
