import { NextRequest } from 'next/server';

/**
 * Runs the real route handlers without a server or database: `db` picks up a client from
 * globalThis, and the session cookie comes from a stand-in for next/headers.
 * Import this file before any route.
 */
process.env.JWT_SECRET = 'test-only-secret-that-is-at-least-32-characters';

export const fakeDb: Record<string, any> = {};
(globalThis as any).prisma = fakeDb;

let sessionToken: string | undefined;
// eslint-disable-next-line @typescript-eslint/no-require-imports -- only the CommonJS export can be replaced
require('next/headers').cookies = async () => ({
  get: () => (sessionToken ? { value: sessionToken } : undefined),
});

/** Work that routes do after answering */
let afterResponse: Promise<unknown> = Promise.resolve();
// eslint-disable-next-line @typescript-eslint/no-require-imports -- as above
Object.defineProperty(require('next/server'), 'after', { value: (task: () => Promise<unknown>) => (afterResponse = task()) });
export const settled = () => afterResponse;

export interface TestUser {
  id: string;
  role: string;
}

export const users = {
  owner: { id: 'owner', role: 'DEVELOPER' },
  other: { id: 'other', role: 'DEVELOPER' },
  admin: { id: 'admin', role: 'ADMIN' },
} satisfies Record<string, TestUser>;

/** Clears the fake database and signs in the given user, or nobody */
export async function signInAs(user: TestUser | null) {
  for (const key of Object.keys(fakeDb)) delete fakeDb[key];
  fakeDb.user = {
    findUnique: async ({ where }: any) => Object.values(users).find((u) => u.id === where.id) ?? null,
  };
  fakeDb.$queryRaw = async () => [{ count: 1, retryAfter: 60 }];
  fakeDb.$executeRaw = async () => 0;
  fakeDb.$transaction = async (steps: Promise<unknown>[]) => Promise.all(steps);

  const { signToken } = await import('../src/lib/auth');
  // The role in the token is deliberately wrong: only the database may decide it
  sessionToken = user ? signToken({ userId: user.id, email: '', name: '', role: 'ADMIN' }) : undefined;
}

export function useSessionToken(token: string) {
  sessionToken = token;
}

export function request(method: string, body?: unknown): NextRequest {
  return new NextRequest('http://localhost/test', {
    method,
    headers: { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

export const withId = (id: string) => ({ params: Promise.resolve({ id }) });
