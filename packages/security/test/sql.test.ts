import assert from 'node:assert/strict';
import { test } from 'node:test';
import { detectVulnerabilities } from '../src/detectors/vulnerabilities';

const found = (content: string, path: string) =>
  detectVulnerabilities(content, path).filter((i) => i.ruleId === 'SEC-SQLI-001').map((i) => `${i.severity} ${i.location.startLine}-${i.location.endLine}`);

const each = (path: string, expected: string[], codes: string[]) => {
  for (const code of codes) assert.deepEqual(found(code, path), expected, `${path}: ${code}`);
};

test('python queries built from variables are found', () => {
  each('a.py', ['CRITICAL 1-1'], [
    'cur.execute(f"SELECT * FROM users WHERE id = {user_id}")',
    "q = f'''SELECT * FROM users WHERE id = '{user.id}' '''",
    'q = rf"DELETE FROM users WHERE id = {request.args[\'id\']}"',
    'q = "SELECT * FROM users WHERE name = \'{}\'".format(name)',
    'q = "SELECT * FROM t WHERE id = %s" % (user_id,)',
    'q = "SELECT * FROM t WHERE id = " + str(user_id)',
  ]);
  each('a.py', ['CRITICAL 1-2'], [
    'q = ("INSERT INTO students (name) "\n     "VALUES (\'%(name)s\')" % {\'name\': name})',
    'q = ("SELECT * FROM t "\n     f"WHERE id = {user_id}")',
    'q = "SELECT * FROM t " \\\n    "WHERE id = " + user_id',
    'q = ("UPDATE t "\n     "SET a = 1 WHERE id = {}").format(user_id)',
  ]);
  each('a.py', ['CRITICAL 2-4'], ['q = f"""\nSELECT *\nFROM t\nWHERE id = {user_id}\n"""']);
});

test('python queries with parameters are not found', () => {
  each('a.py', [], [
    "cur.execute(\n    'SELECT id FROM t WHERE id = %s',\n    (id_,),\n)",
    'cur.execute("SELECT * FROM t WHERE id = ?", (user_id,))',
    'cur.execute("SELECT * FROM t WHERE id = {user_id}")',
    'cur.execute(f"SELECT * FROM t WHERE id IN ({placeholders})", ids)',
    'cur.execute(f"SELECT * FROM {TABLE} LIMIT {int(limit)}")',
    'cur.execute(f"SELECT \'{{}}\' FROM t")',
    'log(f"Could not select {name} from the list")',
    'log(f"select a file from {folder}".upper() if 0 else f"Please select one from {folder}")'.replace('f"select a file', 'f"Now select a file'),
    'q = "SELECT * FROM t"\nname = user_id + "x"',
    '# f"SELECT * FROM t WHERE id = {user_id}"',
  ]);
});

test('javascript queries over several lines are found', () => {
  each('a.ts', ['CRITICAL 2-4'], ['db.query(`\n  SELECT * FROM t\n  WHERE a = 1\n    AND id = ${req.params.id}\n`)']);
  each('a.ts', ['CRITICAL 1-2'], [
    `const q = "SELECT * FROM t " +\n  "WHERE id = '" + req.body.id + "'";`,
    "const q = 'SELECT * FROM t WHERE a = ' +\n  (a ? b : c);",
    "const q = 'SELECT ' + 'a' + ' FROM t' + '' +\n ' WHERE id = ' + id",
  ]);
  each('a.ts', ['CRITICAL 1-1'], ['db.query(`SELECT ${cols} FROM t WHERE a = ${a.b(`x${c}`)} AND d = 1`)']);
});

test('javascript queries with parameters are not found', () => {
  each('a.ts', [], [
    'db.query(`\n  SELECT * FROM t\n  WHERE id = $1`, [id])',
    'prisma.$queryRaw`\n  SELECT * FROM t\n  WHERE id = ${id}`',
    'await sql<User[]>`SELECT * FROM t WHERE id = ${id}`',
    "db.query('SELECT * FROM t WHERE id = ?' + ' LIMIT 1', [a + b])",
    'db.query(`SELECT * FROM t LIMIT ${Number(limit)}`)',
    "db.query(`SELECT * FROM t WHERE id IN (${ids.map(() => '?').join(',')})`, ids)",
    'const q = `SELECT * FROM t`;\nconst x = `${id}`;',
  ]);
});

test('php, ruby, c# and go queries are found', () => {
  each('a.php', ['CRITICAL 1-1'], [
    `<?php $q = "SELECT * FROM users WHERE id = '$id'";`,
    `<?php $q = "SELECT * FROM users WHERE id = {$_GET['id']}";`,
    `<?php $q = 'SELECT * FROM users WHERE id = ' . $_GET['id'] . ' LIMIT 1';`,
  ]);
  each('a.php', [], [
    `<?php $q = 'SELECT * FROM users WHERE id = $id';`,
    `<?php $q = "SELECT * FROM {$wpdb->prefix}users WHERE id = 1";`,
    `<?php $q = "SELECT * FROM users WHERE id = " . (int) $id;`,
    `<?php $q = 'SELECT * FROM users WHERE id = ' . $this->db->escape($id);`,
    `<?php $db->prepare("SELECT * FROM users WHERE id = :id");`,
  ].map((c) => c.replace('(int) $id', '(int)$id')));
  each('a.rb', ['CRITICAL 1-1'], ['q = "SELECT * FROM t WHERE id = #{params[:id]}"']);
  each('a.rb', [], ["q = 'SELECT * FROM t WHERE id = #{id}'"]);
  each('A.cs', ['CRITICAL 1-1'], ['var q = $"SELECT * FROM t WHERE id = {id}";', 'var q = "SELECT * FROM t WHERE id = " + id;']);
  each('A.cs', [], ['var q = "SELECT * FROM t WHERE id = {id}";']);
  each('a.go', ['CRITICAL 2-2'], ['q := fmt.Sprintf(`\nSELECT * FROM t WHERE id = %s`, id)']);
  each('a.go', [], ['q := fmt.Sprintf("SELECT * FROM t LIMIT %d", limit)']);
});

test('raw queries are found, names that sound like it are not', () => {
  each('a.ts', ['HIGH 1-1'], ['db.rawQuery(sql)', 'prisma.$queryRawUnsafe(sql)', 'knex.raw("a" + b)']);
  each('a.ts', [], ['const query = rawQuery.trim();']);
});

test('only a table name from a variable is less serious', () => {
  each('a.py', ['HIGH 1-1'], ['q = f"SELECT * FROM {table} WHERE id = 1"', 'q = "DELETE FROM " + table']);
  each('a.py', ['CRITICAL 1-1'], ['q = f"SELECT * FROM {table} WHERE id = {user_id}"']);
});

test('the snippet shows every line up to the variable', () => {
  const [issue] = detectVulnerabilities('x()\nq = ("SELECT * FROM t "\n     f"WHERE id = {user_id}")', 'a.py');
  assert.equal(issue.location.snippet, 'q = ("SELECT * FROM t "\n     f"WHERE id = {user_id}")');
});

test('awkward files stay fast', () => {
  for (const unit of ['SELECT ', '"SELECT ', "f'SELECT {a} FROM ", '`SELECT ${', '"select " + ', "'''SELECT\n", 'SELECT\n"', '"SELECT" + (']) {
    for (const path of ['a.py', 'a.ts', 'a.php']) {
      const content = unit.repeat(300_000 / unit.length).replace(/[^\n]{5000}/g, '$&\n');
      const start = Date.now();
      detectVulnerabilities(content, path);
      assert.ok(Date.now() - start < 3000, `${path}: ${unit} took ${Date.now() - start} ms`);
    }
  }
});
