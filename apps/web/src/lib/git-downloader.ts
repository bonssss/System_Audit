import { ProjectFileEntry } from '@ai-scanner/scanner-core';
import { extractZipFiles } from './scanner-service';
import { logger } from './logger';
import { HttpError, LIMITS, readBodyLimited } from './request-limits';

const FETCH_TIMEOUT_MS = 30_000;
const MAX_REDIRECTS = 5;

// Every host the server may contact, including the ones archive downloads redirect to
const ALLOWED_FETCH_HOSTS = new Set([
  'github.com',
  'codeload.github.com',
  'gitlab.com',
]);

interface GitRepository {
  host: 'github.com' | 'gitlab.com';
  /** Everything before the repository name; GitLab allows nested groups */
  owner: string;
  repoName: string;
}

/**
 * Parses a user-supplied URL into validated parts. Request URLs are rebuilt from these
 * parts, so the raw input never decides where the server connects.
 */
export function parseGitUrl(gitUrl: unknown): GitRepository {
  const invalid = () =>
    new HttpError(400, 'Enter a public GitHub link, such as https://github.com/org/repo');

  if (typeof gitUrl !== 'string') throw invalid();
  const input = gitUrl.trim();

  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(input) ? input : `https://${input}`);
  } catch {
    throw invalid();
  }

  const host = url.hostname.replace(/^www\./, '');
  if ((host !== 'github.com' && host !== 'gitlab.com') || url.port || url.username || url.password) {
    throw invalid();
  }

  let segments = url.pathname.split('/').filter(Boolean);
  if (host === 'github.com') {
    segments = segments.slice(0, 2);
  } else if (segments.includes('-')) {
    // GitLab puts page routes such as /-/tree/main after the project path
    segments = segments.slice(0, segments.indexOf('-'));
  }
  if (segments.length < 2) throw invalid();

  segments[segments.length - 1] = segments[segments.length - 1].replace(/\.git$/i, '');
  if (!segments.every((s) => /^[A-Za-z0-9._-]+$/.test(s))) throw invalid();

  return {
    host,
    owner: segments.slice(0, -1).join('/'),
    repoName: segments[segments.length - 1],
  };
}

/**
 * fetch() limited to the known Git hosts. Redirects are followed manually so each hop is checked.
 */
async function fetchFromGitHost(startUrl: string): Promise<Response> {
  const signal = AbortSignal.timeout(FETCH_TIMEOUT_MS);
  let url = new URL(startUrl);

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (url.protocol !== 'https:' || url.port || !ALLOWED_FETCH_HOSTS.has(url.hostname)) {
      throw new Error(`Refusing to fetch from disallowed host "${url.host}"`);
    }

    const res = await fetch(url, {
      headers: { 'User-Agent': 'AI-Project-Scanner/1.0' },
      redirect: 'manual',
      signal,
    });

    const location = res.headers.get('location');
    if (res.status < 300 || res.status >= 400 || !location) return res;
    url = new URL(location, url);
  }

  throw new Error('Too many redirects while fetching repository');
}

/**
 * Downloads the default branch of a public repository. "HEAD" stands for that branch,
 * whatever it is called.
 */
export async function downloadGitRepository(gitUrl: string): Promise<{ files: ProjectFileEntry[]; repoName: string }> {
  const { host, owner, repoName } = parseGitUrl(gitUrl);
  const archiveUrl =
    host === 'github.com'
      ? `https://github.com/${owner}/${repoName}/archive/HEAD.zip`
      : `https://gitlab.com/${owner}/${repoName}/-/archive/HEAD/${repoName}-HEAD.zip`;
  const unavailable = () => new HttpError(502, `${host} did not send the project. Try again later, or upload it as a .zip file.`);

  let res: Response;
  try {
    res = await fetchFromGitHost(archiveUrl);
  } catch (err) {
    logger.warn({ err, host, owner, repoName }, 'Repository download failed');
    throw unavailable();
  }
  if (!res.ok) {
    await res.body?.cancel();
    logger.warn({ status: res.status, host, owner, repoName }, 'Repository download was refused');
    // Private repositories look like missing ones: 404 on GitHub, 403 on GitLab
    if (res.status === 404 || res.status === 403) {
      throw new HttpError(400, 'That repository could not be opened. Check the link, and that the repository is public.');
    }
    throw unavailable();
  }

  const files = await extractZipFiles(await readBodyLimited(res, LIMITS.archiveBytes, 'Repository archive'));
  return {
    // Archives put everything in one folder, such as "repo-1a2b3c/"
    files: files.map((f) => ({ ...f, path: f.path.slice(f.path.indexOf('/') + 1) })),
    repoName,
  };
}
