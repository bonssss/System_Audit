import assert from 'node:assert/strict';
import { test } from 'node:test';
import { analyzeDocumentation } from '../src/modules/documentation';
import { analyzeCodeQuality } from '../src/modules/quality';

const notes = (content: string, path = 'a.ts') =>
  analyzeDocumentation([{ path, content, size: 0 }]).issues.flatMap((i) => /^DOC-(TODO|FIXME)/.test(i.ruleId) ? [i.location.startLine] : []);

test('notes in comments are found', () => {
  assert.deepEqual(notes('// TODO clean up\nx(); // FIXME: wrong\n/*\n * HACK\n */\n// later, TODO: this'), [1, 2, 4, 6]);
  assert.deepEqual(notes('# TODO clean up', 'a.py'), [1]);
  assert.deepEqual(notes('- TODO write this\n\nTODO: and this', 'a.md'), [1, 3]);
});

test('mentions of the words are not notes', () => {
  assert.deepEqual(notes("const title = 'FIXME: x';\nconst todo = list.TODO;\n// Finds TODO and FIXME\nif (tag === 'FIXME') x();"), []);
  assert.deepEqual(notes('| `DOC-TODO-001` | Comments marked `TODO`, `HACK` or `XXX` |\nMy todo app', 'a.md'), []);
});

test('numbers in text and well-known ones need no name', () => {
  const magic = (content: string) =>
    analyzeCodeQuality([{ path: 'a.ts', content, size: 0 }]).issues.filter((i) => i.ruleId === 'QUAL-MAGICNUM-001').length;
  assert.equal(magic("x('CVE-2021-23337');\nif (size > 5 * 1024) y();\nz(now * 1000);"), 0);
  assert.equal(magic('if (size > 1500) y();'), 1);
});
