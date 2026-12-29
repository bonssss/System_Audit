import { fakeDb, request, signInAs, users, withId } from './helpers';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import JSZip from 'jszip';
import { POST as login } from '../src/app/api/auth/login/route';
import { GET as listIssues } from '../src/app/api/issues/route';
import { POST as startScan } from '../src/app/api/scan/route';
import { GET as getScan } from '../src/app/api/scans/[id]/route';
import { parseGitUrl } from '../src/lib/git-downloader';
import { HttpError, LIMITS, readBodyLimited } from '../src/lib/request-limits';
import { extractZipFiles } from '../src/lib/scanner-service';

const zipOf = (files: Record<string, string>) => {
  const zip = new JSZip();
  for (const [path, content] of Object.entries(files)) zip.file(path, content);
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
};
const status = (code: number) => (err: unknown) => err instanceof HttpError && err.status === code;

test('archives are extracted, skipping dependencies and binaries', async () => {
  const files = await extractZipFiles(await zipOf({ 'src/a.ts': 'const s = "é✓";', 'node_modules/x/i.js': 'x', 'logo.png': 'x' }));
  assert.deepEqual(files.map((f) => [f.path, f.content]), [['src/a.ts', 'const s = "é✓";']]);
});

test('zip bombs, oversized file counts and non-archives are rejected', async () => {
  await assert.rejects(extractZipFiles(await zipOf({ 'a.ts': 'a'.repeat(LIMITS.extractedBytes + 1) })), status(413));
  const many = Object.fromEntries(Array.from({ length: LIMITS.fileCount + 1 }, (_, i) => [`f${i}.ts`, 'x']));
  await assert.rejects(extractZipFiles(await zipOf(many)), status(413));
  await assert.rejects(extractZipFiles(Buffer.from('not a zip')), status(400));
});

test('bodies are cut off at the limit without trusting Content-Length', async () => {
  const endless = new ReadableStream({ pull: (c) => c.enqueue(new Uint8Array(1024)) });
  await assert.rejects(readBodyLimited(new Response(endless), 10_000, 'Body'), status(413));
  assert.equal((await readBodyLimited(new Response('hello'), 5, 'Body')).toString(), 'hello');
});

test('only GitHub and GitLab repository URLs are accepted', () => {
  assert.deepEqual(parseGitUrl('https://github.com/org/repo.git'), { host: 'github.com', owner: 'org', repoName: 'repo' });
  assert.deepEqual(parseGitUrl('github.com/org/repo/tree/main'), { host: 'github.com', owner: 'org', repoName: 'repo' });
  assert.deepEqual(parseGitUrl('https://gitlab.com/a/b/c/-/tree/main'), { host: 'gitlab.com', owner: 'a/b', repoName: 'c' });
  for (const url of [
    'http://127.0.0.1/a/b', 'http://169.254.169.254/a/b', 'http://github.com@127.0.0.1/a/b', 'http://127.0.0.1/github.com/a',
    'https://github.com.evil.test/a/b', 'https://github.com:8080/a/b', 'file:///etc/passwd', 'https://github.com/a', { x: 1 },
  ]) {
    assert.throws(() => parseGitUrl(url), status(400), String(url));
  }
});

test('requests over the rate limit get 429', async () => {
  await signInAs(null);
  fakeDb.$queryRaw = async () => [{ count: 1000, retryAfter: 90 }];
  const res = await login(request('POST', { email: 'a@example.test', password: 'x' }));
  assert.equal(res.status, 429);
  assert.equal(res.headers.get('retry-after'), '90');
});

test('malformed source files are rejected', async () => {
  await signInAs(users.owner);
  assert.equal((await startScan(request('POST', { files: [{ path: 'a.ts' }] }))).status, 400);
});

test('issues are listed by severity and the limit drops the least severe', async () => {
  await signInAs(users.owner);
  const all = ['INFO', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].flatMap((severity) => Array.from({ length: 30 }, () => ({ severity })));
  fakeDb.issue = {
    findMany: async ({ where, take }: any) => all.filter((i) => i.severity === where.severity).slice(0, take),
  };
  const listed = (await (await listIssues(request('GET'))).json()).data.map((i: any) => i.severity);
  assert.equal(listed.length, 100);
  assert.deepEqual([...new Set(listed)], ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']);

  fakeDb.scan = { findUnique: async () => ({ id: 's', project: { userId: 'owner' }, issues: all, dependencies: [] }) };
  fakeDb.report = { findFirst: async () => null };
  const scan = (await (await getScan(request('GET'), withId('s'))).json()).data;
  assert.deepEqual([...new Set(scan.issues.map((i: any) => i.severity))], ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFO']);
});
