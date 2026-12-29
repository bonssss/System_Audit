import { fakeDb, request, signInAs, users, useSessionToken } from './helpers';
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import bcrypt from 'bcryptjs';
import { DELETE as deleteAccount, GET as me } from '../src/app/api/auth/me/route';
import { POST as changePassword } from '../src/app/api/auth/password/route';
import { POST as login } from '../src/app/api/auth/login/route';

const PASSWORD = 'old-password';
let account: any;
let deleted: string[];

beforeEach(async () => {
  await signInAs(users.owner);
  account = { ...users.owner, email: 'o@example.test', name: 'Owner', passwordHash: await bcrypt.hash(PASSWORD, 4) };
  deleted = [];
  fakeDb.user = {
    findUnique: async () => account,
    update: async ({ data }: any) => (account = { ...account, ...data }),
    delete: async () => deleted.push('user'),
  };
  fakeDb.project = { deleteMany: async ({ where }: any) => deleted.push(`projects of ${where.userId}`) };
});

const signIn = async (password: string) => {
  const res = await login(request('POST', { email: account.email, password }));
  return { status: res.status, token: res.cookies.get('ai_scanner_session')?.value ?? '' };
};

test('changing the password signs out other devices but not this one', async () => {
  const other = await signIn(PASSWORD);
  useSessionToken((await signIn(PASSWORD)).token);

  const res = await changePassword(request('POST', { currentPassword: PASSWORD, newPassword: 'new-password' }));
  assert.equal(res.status, 200);

  useSessionToken(res.cookies.get('ai_scanner_session')!.value);
  assert.equal((await me()).status, 200);
  useSessionToken(other.token);
  assert.equal((await me()).status, 401);
  assert.equal((await signIn(PASSWORD)).status, 401);
  assert.equal((await signIn('new-password')).status, 200);
});

test('a wrong current password or a short new one changes nothing', async () => {
  const before = account.passwordHash;
  for (const body of [{ currentPassword: 'wrong', newPassword: 'new-password' }, { currentPassword: PASSWORD, newPassword: 'short' }, {}, null]) {
    assert.equal((await changePassword(request('POST', body))).status, 400);
  }
  assert.equal(account.passwordHash, before);
});

test('deleting an account needs the password and removes its projects', async () => {
  assert.equal((await deleteAccount(request('DELETE', { password: 'wrong' }))).status, 400);
  assert.deepEqual(deleted, []);
  assert.equal((await deleteAccount(request('DELETE', { password: PASSWORD }))).status, 200);
  assert.deepEqual(deleted, ['projects of owner', 'user']);
});

test('the password hash is never sent to the browser', async () => {
  assert.doesNotMatch(await (await me()).text(), /passwordHash/);
});

test('an outage is not treated as being signed out', async () => {
  fakeDb.user.findUnique = async () => {
    throw new Error('database down');
  };
  const res = await me();
  assert.equal(res.status, 500);
  assert.equal(res.headers.get('set-cookie'), null);
});
