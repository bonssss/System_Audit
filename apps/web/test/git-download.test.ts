import './helpers';
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import JSZip from 'jszip';
import { downloadGitRepository } from '../src/lib/git-downloader';
import { HttpError } from '../src/lib/request-limits';

const realFetch = globalThis.fetch;
let requested: string[] = [];

/** Answers each address with a prepared response, and any other with 404 */
function serve(responses: Record<string, () => Response>) {
  requested = [];
  globalThis.fetch = async (url) => {
    requested.push(String(url));
    return responses[String(url)]?.() ?? new Response('', { status: 404 });
  };
}
const failsWith = (status: number, message: RegExp) => (err: unknown) =>
  err instanceof HttpError && err.status === status && message.test(err.message);

afterEach(() => {
  globalThis.fetch = realFetch;
});

test('the default branch is downloaded whatever its name', async () => {
  const zip = await new JSZip().file('repo-1a2b3c/src/a.ts', 'x').file('repo-1a2b3c/README.md', 'y').generateAsync({ type: 'arraybuffer' });
  const target = 'https://codeload.github.com/org/repo/zip/1a2b3c';
  serve({
    'https://github.com/org/repo/archive/HEAD.zip': () => new Response(null, { status: 302, headers: { location: target } }),
    [target]: () => new Response(zip),
  });
  const { files, repoName } = await downloadGitRepository('https://github.com/org/repo/tree/some-branch');
  assert.equal(repoName, 'repo');
  assert.deepEqual(files.map((f) => f.path).sort(), ['README.md', 'src/a.ts']);
  assert.equal(requested.length, 2);
});

test('missing repositories and outages are explained differently', async () => {
  serve({});
  await assert.rejects(downloadGitRepository('github.com/org/missing'), failsWith(400, /is public/));
  serve({ 'https://gitlab.com/a/b/repo/-/archive/HEAD/repo-HEAD.zip': () => new Response('', { status: 403 }) });
  await assert.rejects(downloadGitRepository('gitlab.com/a/b/repo'), failsWith(400, /is public/));
  serve({ 'https://github.com/org/repo/archive/HEAD.zip': () => new Response('', { status: 503 }) });
  await assert.rejects(downloadGitRepository('github.com/org/repo'), failsWith(502, /Try again/));
});

test('redirects to other hosts are not followed', async () => {
  serve({
    'https://github.com/org/repo/archive/HEAD.zip': () =>
      new Response(null, { status: 302, headers: { location: 'http://169.254.169.254/latest/meta-data' } }),
  });
  await assert.rejects(downloadGitRepository('github.com/org/repo'), failsWith(502, /Try again/));
  assert.equal(requested.length, 1);
});
