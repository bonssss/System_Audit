import assert from 'node:assert/strict';
import { test } from 'node:test';
import { detectSecrets } from '../src';

const SECRET = 'Zx9qLm2Vt7Kp4Wb';
// Assembled at runtime so secret scanners do not flag this file
const AWS_KEY = ['AKIA', 'QWERTYUIOP123456'].join('');

test('unquoted, quoted and exported secrets in .env files are found', () => {
  for (const line of [`DB_PASSWORD=${SECRET}`, `JWT_SECRET="${SECRET}"`, `export API_KEY='${SECRET}'`, `AUTH_TOKEN=${SECRET} # note`]) {
    for (const path of ['.env', 'apps/web/.env.local', 'prod.env']) {
      assert.equal(detectSecrets(line, path).length, 1, `${path}: ${line}`);
    }
  }
});

test('ordinary .env settings are not secrets', () => {
  const content = [
    'NEXT_PUBLIC_API_KEY=pk9qLm2Vt7Kp4Wb',
    'JWT_SECRET=your-256-bit-secret-jwt-key',
    'API_KEY=changeme-please',
    'TOKEN_URL=https://auth.internal/oauth/token',
    'DB_PASSWORD=',
    'DB_PASSWORD=${VAULT_PASSWORD}',
    'APP_NAME=Zx9qLm2Vt7Kp4Wb',
    `# DB_PASSWORD=${SECRET}`,
  ].join('\n');
  assert.deepEqual(detectSecrets(content, '.env'), []);
  assert.deepEqual(detectSecrets(`DB_PASSWORD=${SECRET}`, '.env.example'), []);
});

test('real keys are found even in example files', () => {
  assert.equal(detectSecrets(`KEY_ID=${AWS_KEY}`, '.env.example').length, 1);
});

test('sample database logins are ignored in example files only', () => {
  const url = (login: string) => `DATABASE_URL="postgresql://${login}@localhost:5432/app"`;
  for (const login of ['postgres:postgres', 'app:password', 'app:app']) {
    assert.deepEqual(detectSecrets(url(login), '.env.example'), [], login);
    assert.equal(detectSecrets(url(login), 'src/db.ts').length, 1, login);
  }
  assert.equal(detectSecrets(url(`app:${SECRET}`), '.env.example').length, 1);
});

test('findings never contain the secret, even with two on one line', () => {
  const line = `const a = { password: '${SECRET}', aws: '${AWS_KEY}' };`;
  const issues = detectSecrets(line, 'a.ts');
  assert.equal(issues.length, 2);
  assert.ok(!JSON.stringify(issues).includes(SECRET));
  assert.ok(!JSON.stringify(issues).includes(AWS_KEY));
  assert.ok(issues[0].location.snippet?.startsWith('const a = { password:'));
});

test('one value is reported once', () => {
  assert.equal(detectSecrets(`AWS_SECRET_TOKEN=${AWS_KEY}`, '.env').length, 1);
});
