import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isTestPath } from '../src';

test('tests are recognised by folder and by name', () => {
  for (const path of ['tests/a.py', 'src/__tests__/a.js', 'pkg/a_test.go', 'src/a.test.tsx', 'a.spec.ts', 'app/test_views.py', 'app/tests.py', 'src/test/java/A.java', 'src/CartTest.java', 'spec/a_spec.rb']) {
    assert.equal(isTestPath(path), true, path);
  }
  for (const path of ['src/contest.ts', 'src/latest/a.ts', 'src/testing.ts', 'src/Latest.java', 'src/inspect.ts', 'attest.py', 'src/test-files.ts']) {
    assert.equal(isTestPath(path), false, path);
  }
});
