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
  'api.github.com',
  'raw.githubusercontent.com',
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
    new HttpError(400, 'Enter a public GitHub or GitLab repository URL, e.g. https://github.com/org/repo');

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
 * Downloads and extracts source code files from a public Git repository URL
 */
export async function downloadGitRepository(gitUrl: string): Promise<{ files: ProjectFileEntry[]; defaultBranch: string; repoName: string }> {
  const { host, owner, repoName } = parseGitUrl(gitUrl);

  logger.info({ host, owner, repoName }, 'Fetching Git repository archive...');

  // Try downloading ZIP archive from main / master branch
  const branches = ['main', 'master', 'trunk', 'develop'];
  let zipBuffer: Buffer | null = null;
  let successfulBranch = 'main';

  for (const branch of branches) {
    const zipUrl =
      host === 'github.com'
        ? `https://github.com/${owner}/${repoName}/archive/refs/heads/${branch}.zip`
        : `https://gitlab.com/${owner}/${repoName}/-/archive/${branch}/${repoName}-${branch}.zip`;

    try {
      const res = await fetchFromGitHost(zipUrl);

      if (res.ok) {
        const archive = await readBodyLimited(res, LIMITS.archiveBytes, 'Repository archive');
        if (archive.byteLength > 100) {
          zipBuffer = archive;
          successfulBranch = branch;
          break;
        }
      }
    } catch (err) {
      if (err instanceof HttpError) throw err;
      logger.warn({ branch, err }, 'Failed to fetch branch zip archive, trying next');
    }
  }

  if (!zipBuffer) {
    // If direct zip download fails, try GitHub API tree if it's GitHub
    if (host === 'github.com') {
      try {
        const treeRes = await fetchFromGitHost(`https://api.github.com/repos/${owner}/${repoName}/git/trees/main?recursive=1`);
        if (treeRes.ok) {
          const treeData = await treeRes.json();
          const tree = treeData.tree || [];
          const files: ProjectFileEntry[] = [];
          let remainingBytes: number = LIMITS.extractedBytes;

          for (const item of tree.slice(0, 50)) {
            if (item.type === 'blob' && !item.path.includes('.git/') && !item.path.includes('node_modules/')) {
              try {
                const rawRes = await fetchFromGitHost(`https://raw.githubusercontent.com/${owner}/${repoName}/main/${item.path}`);
                if (rawRes.ok) {
                  const raw = await readBodyLimited(rawRes, remainingBytes, 'Repository');
                  remainingBytes -= raw.byteLength;
                  const content = raw.toString('utf8');
                  files.push({
                    path: item.path,
                    content,
                    size: content.length,
                  });
                }
              } catch (err) {
                if (err instanceof HttpError) throw err;
              }
            }
          }

          if (files.length > 0) {
            return { files, defaultBranch: 'main', repoName };
          }
        }
      } catch (apiErr) {
        if (apiErr instanceof HttpError) throw apiErr;
        logger.error({ apiErr }, 'GitHub API tree fetch failed');
      }
    }

    throw new Error(`Could not access repository at "${gitUrl}". Ensure it is public and contains a main or master branch.`);
  }

  const rawFiles = await extractZipFiles(zipBuffer);

  // Strip top-level archive directory prefix (e.g. "repo-main/src/..." -> "src/...")
  const files: ProjectFileEntry[] = rawFiles.map((f) => {
    const parts = f.path.split('/');
    const cleanedPath = parts.length > 1 ? parts.slice(1).join('/') : f.path;
    return {
      ...f,
      path: cleanedPath,
    };
  });

  return {
    files,
    defaultBranch: successfulBranch,
    repoName,
  };
}
