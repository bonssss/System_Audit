import { fakeDb, request, signInAs, useSessionToken, users, withId } from './helpers';
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import jwt from 'jsonwebtoken';
import { POST as explain } from '../src/app/api/ai/explain/route';
import { GET as me } from '../src/app/api/auth/me/route';
import { POST as register } from '../src/app/api/auth/register/route';
import { PATCH as patchIssue } from '../src/app/api/issues/[id]/route';
import { DELETE as deleteProject, GET as getProject } from '../src/app/api/projects/[id]/route';
import { POST as startScan } from '../src/app/api/scan/route';
import { GET as getScan } from '../src/app/api/scans/[id]/route';

let writes: string[] = [];

function addProject(ownerId: string | null) {
  const project = { id: 'p1', userId: ownerId };
  const record = (name: string) => async () => {
    writes.push(name);
    return {};
  };
  fakeDb.project = { findUnique: async () => project, delete: record('delete project'), create: record('create project') };
  fakeDb.scan = {
    findUnique: async () => ({ id: 's1', project, issues: [], dependencies: [] }),
    create: record('create scan'),
  };
  fakeDb.issue = { findUnique: async () => ({ id: 'i1', scan: { project } }), update: record('update issue') };
  fakeDb.report = { findFirst: async () => null };
}

const actions: Record<string, () => Promise<Response>> = {
  'read scan': () => getScan(request('GET'), withId('s1')),
  'read project': () => getProject(request('GET'), withId('p1')),
  'update issue': () => patchIssue(request('PATCH', { status: 'RESOLVED' }), withId('i1')),
  'delete project': () => deleteProject(request('DELETE'), withId('p1')),
};
const scanIntoProject = () => startScan(request('POST', { projectId: 'p1', files: [{ path: 'a.ts', content: 'x' }] }));

beforeEach(() => {
  writes = [];
});

for (const [name, act] of Object.entries({ ...actions, 'scan into project': scanIntoProject })) {
  test(`${name}: refused when signed out or not the owner`, async () => {
    await signInAs(null);
    addProject('owner');
    assert.equal((await act()).status, 401);

    await signInAs(users.other);
    addProject('owner');
    assert.equal((await act()).status, 403);

    // Projects without an owner are for admins only
    addProject(null);
    assert.equal((await act()).status, 403);
    assert.deepEqual(writes, []);
  });
}

for (const [name, act] of Object.entries(actions)) {
  test(`${name}: allowed for the owner and admins`, async () => {
    for (const user of [users.owner, users.admin]) {
      await signInAs(user);
      addProject('owner');
      assert.equal((await act()).status, 200, user.id);
    }
  });
}

test('a finding only accepts known statuses', async () => {
  await signInAs(users.owner);
  addProject('owner');
  for (const status of ['DONE', '', undefined, { set: 'OPEN' }]) {
    assert.equal((await patchIssue(request('PATCH', { status }), withId('i1'))).status, 400);
  }
  assert.deepEqual(writes, []);
});

test('signed-out visitors cannot use the AI endpoint', async () => {
  await signInAs(null);
  assert.equal((await explain(request('POST', { issue: {} }))).status, 401);
});

test('registration ignores a requested role', async () => {
  await signInAs(null);
  let created: any;
  fakeDb.user.findUnique = async () => null;
  fakeDb.user.create = async ({ data }: any) => (created = { id: 'new', ...data });

  const res = await register(request('POST', { name: 'Eve', email: 'eve@example.test', password: 'secret1', role: 'ADMIN' }));
  assert.equal(res.status, 200);
  assert.equal(created.role, 'DEVELOPER');
});

test('tokens signed with a published secret are rejected', async () => {
  await signInAs(users.owner);
  assert.equal((await me()).status, 200);
  useSessionToken(jwt.sign({ userId: 'owner' }, 'super-secret-production-grade-jwt-key-32-chars-long'));
  assert.equal((await me()).status, 401);
});

test('missing, short and published secrets stop sign-in instead of being used', async () => {
  const { signToken } = await import('../src/lib/auth');
  const original = process.env.JWT_SECRET;
  try {
    for (const secret of ['', 'short', 'production-grade-random-secret-key-32-chars']) {
      process.env.JWT_SECRET = secret;
      assert.throws(() => signToken({ userId: 'x', email: '', name: '', role: '' }), /JWT_SECRET must be set/);
    }
  } finally {
    process.env.JWT_SECRET = original;
  }
});
