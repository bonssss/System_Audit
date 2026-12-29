import { fakeDb, request, settled, signInAs, users, useSessionToken } from './helpers';
import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { POST as forgot } from '../src/app/api/auth/forgot-password/route';
import { GET as me } from '../src/app/api/auth/me/route';
import { POST as reset } from '../src/app/api/auth/reset-password/route';

const realFetch = globalThis.fetch;
let account: any;
let sent: any[];

beforeEach(async () => {
  await signInAs(null);
  account = { ...users.owner, email: 'o@example.test', name: 'Owner', passwordHash: await bcrypt.hash('old-password', 4) };
  fakeDb.user = {
    findUnique: async ({ where }: any) => (where.id === account.id || where.email === account.email ? account : null),
    updateMany: async ({ where, data }: any) => {
      if (where.passwordHash !== account.passwordHash) return { count: 0 };
      account = { ...account, ...data };
      return { count: 1 };
    },
  };
  Object.assign(process.env, { RESEND_API_KEY: 'test-key', EMAIL_FROM: 'System Audit <a@example.test>', APP_URL: 'https://audit.example.test/' });
  sent = [];
  globalThis.fetch = async (url, init) => {
    sent.push({ url, ...JSON.parse(String(init!.body)) });
    return new Response('{}');
  };
});

afterEach(() => {
  globalThis.fetch = realFetch;
  for (const key of ['RESEND_API_KEY', 'EMAIL_FROM', 'APP_URL']) delete process.env[key];
});

async function ask(email: string) {
  const res = await forgot(request('POST', { email }));
  await settled();
  return res;
}
const codeFrom = (email: any) => email.text.match(/https:\/\/audit\.example\.test\/reset-password#(\S+)/)[1];
const setPassword = (token: unknown, password = 'new-password') => reset(request('POST', { token, password }));

test('an emailed link sets a new password once and signs in', async () => {
  assert.equal((await ask('O@Example.test')).status, 200);
  assert.deepEqual(sent.map((e) => [e.url, e.to]), [['https://api.resend.com/emails', ['o@example.test']]]);
  const code = codeFrom(sent[0]);

  const res = await setPassword(code);
  assert.equal(res.status, 200);
  assert.ok(await bcrypt.compare('new-password', account.passwordHash));
  useSessionToken(res.cookies.get('ai_scanner_session')!.value);
  assert.equal((await me()).status, 200);

  assert.equal((await setPassword(code, 'another-password')).status, 400);
  assert.ok(await bcrypt.compare('new-password', account.passwordHash));
});

test('the answer does not show whether an address has an account', async () => {
  const [known, unknown] = [await ask('o@example.test'), await ask('nobody@example.test')];
  assert.equal(known.status, unknown.status);
  assert.equal(await known.text(), await unknown.text());
  assert.equal(sent.length, 1);
});

test('only valid reset codes are accepted, and they are not sessions', async () => {
  const secret = process.env.JWT_SECRET!;
  await ask('o@example.test');
  const code = codeFrom(sent[0]);
  const { pv } = jwt.decode(code) as jwt.JwtPayload;
  const bad = {
    'session token': jwt.sign({ userId: account.id, pv }, secret, { subject: account.id }),
    expired: jwt.sign({ pv }, secret, { subject: account.id, audience: 'password-reset', expiresIn: -1 }),
    'other secret': jwt.sign({ pv }, 'x'.repeat(40), { subject: account.id, audience: 'password-reset' }),
    'no version': jwt.sign({}, secret, { subject: account.id, audience: 'password-reset' }),
    empty: '',
    missing: undefined,
  };
  for (const [name, token] of Object.entries(bad)) assert.equal((await setPassword(token)).status, 400, name);
  assert.equal((await setPassword(code, 'short')).status, 400);
  assert.ok(await bcrypt.compare('old-password', account.passwordHash));

  useSessionToken(code);
  assert.equal((await me()).status, 401);
});

test('without email settings, production says so instead of pretending', async () => {
  delete process.env.RESEND_API_KEY;
  const env = process.env as Record<string, string | undefined>;
  const original = env.NODE_ENV;
  env.NODE_ENV = 'production';
  try {
    const res = await ask('o@example.test');
    assert.equal(res.status, 503);
    assert.match(await res.text(), /can't send email/);
  } finally {
    if (original === undefined) delete env.NODE_ENV;
    else env.NODE_ENV = original;
  }
  assert.equal(sent.length, 0);
});

test('a failed email is not shown to the visitor', async () => {
  globalThis.fetch = async () => new Response('domain not verified', { status: 403 });
  assert.equal((await ask('o@example.test')).status, 200);
});
