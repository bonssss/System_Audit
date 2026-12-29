import assert from 'node:assert/strict';
import { test } from 'node:test';
import { detectVulnerabilities } from '../src';

const rulesFor = (code: string, path = 'a.ts') => detectVulnerabilities(code, path).map((i) => i.ruleId);

test('JavaScript and TypeScript variants are checked like .js and .ts', () => {
  for (const ext of ['js', 'jsx', 'mjs', 'cjs', 'ts', 'tsx', 'mts', 'cts']) {
    assert.deepEqual(rulesFor('eval(input)', `a.${ext}`), ['SEC-CMDI-001'], ext);
  }
  assert.deepEqual(rulesFor('eval(input)', 'notes.txt'), []);
});

test('SQL built from variables is reported', () => {
  for (const code of [
    'db.query(`SELECT * FROM users WHERE id = ${id}`)',
    'db.query("SELECT * FROM users WHERE id = \'" + id)',
    'db.query(`SELECT ${columns} FROM users`)',
    'db.query("select * from users where id = " + id)',
    'db.query(`DELETE FROM users WHERE id = ${id}`)',
    'db.query(`UPDATE users SET name = ${name}`)',
    'db.query("INSERT INTO users VALUES (" + name)',
  ]) {
    assert.deepEqual(rulesFor(code), ['SEC-SQLI-001'], code);
  }
  assert.deepEqual(rulesFor('cur.execute("SELECT * FROM t WHERE id = %s" % user_id)', 'a.py'), ['SEC-SQLI-001']);
});

test('UI text and parameterized queries are not SQL injection', () => {
  for (const code of [
    'confirm(`Delete ${name}?`)',
    '<button title={`Update ${item}`}>',
    'label = "Select " + kind',
    'db.query("SELECT * FROM users WHERE id = $1", [id])',
    'db.$queryRaw`SELECT * FROM users WHERE id = ${id}`',
    'db.$queryRaw<User[]>`SELECT * FROM users WHERE id = ${id}`',
  ]) {
    assert.deepEqual(rulesFor(code, 'a.tsx'), [], code);
  }
});

test('hostile long lines are checked quickly', () => {
  const start = Date.now();
  for (const part of ['SELECT FROM ', 'SELECT ', 'UPDATE ', '$queryRaw<', 'DELETE FROM + ']) {
    detectVulnerabilities(part.repeat(5000 / part.length), 'a.ts');
  }
  assert.ok(Date.now() - start < 1000);
});
