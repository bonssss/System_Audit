import { DependencyItem, ScanIssue, Severity } from '@ai-scanner/shared';
import { ProjectFileEntry } from './statistics';
import { isVersionAffected, minimumNpmVersion, minimumPipVersion, VersionRange } from '../versions';

interface Advisory {
  ecosystem: 'npm' | 'pip';
  name: string;
  affected: VersionRange[];
  cve: string;
  severity: Severity;
  title: string;
  description: string;
}

// Small built-in advisory list for offline scanning. Ranges and severities follow https://osv.dev
const ADVISORIES: Advisory[] = [
  {
    ecosystem: 'npm',
    name: 'jsonwebtoken',
    affected: [{ fixed: '9.0.0' }],
    cve: 'CVE-2022-23539',
    severity: 'HIGH',
    title: 'Unrestricted key type could lead to legacy key usage',
    description: 'jsonwebtoken before 9.0.0 accepts insecure key types for some signature algorithms.',
  },
  {
    ecosystem: 'npm',
    name: 'jsonwebtoken',
    affected: [{ fixed: '9.0.0' }],
    cve: 'CVE-2022-23540',
    severity: 'MEDIUM',
    title: 'Signature validation bypass due to insecure default algorithm in jwt.verify()',
    description: 'jsonwebtoken before 9.0.0 can accept unsigned tokens when no algorithms are specified and the key is falsy.',
  },
  {
    ecosystem: 'npm',
    name: 'lodash',
    affected: [{ fixed: '4.17.21' }],
    cve: 'CVE-2021-23337',
    severity: 'HIGH',
    title: 'Command injection via the template function',
    description: 'lodash before 4.17.21 allows command injection through template options.',
  },
  {
    ecosystem: 'npm',
    name: 'axios',
    affected: [{ fixed: '0.21.1' }],
    cve: 'CVE-2020-28168',
    severity: 'MEDIUM',
    title: 'Server-side request forgery via redirects that bypass the proxy',
    description: 'axios before 0.21.1 does not apply the configured proxy when following redirects.',
  },
  {
    ecosystem: 'pip',
    name: 'django',
    affected: [
      { introduced: '3.2a1', fixed: '3.2.14' },
      { introduced: '4.0a1', fixed: '4.0.6' },
    ],
    cve: 'CVE-2022-34265',
    severity: 'CRITICAL',
    title: 'SQL injection in Trunc() and Extract() database functions',
    description: 'Untrusted lookup_name or kind arguments to Trunc and Extract allow SQL injection.',
  },
  {
    ecosystem: 'pip',
    name: 'requests',
    affected: [{ fixed: '2.20.0' }],
    cve: 'CVE-2018-18074',
    severity: 'HIGH',
    title: 'Credentials leaked on HTTPS to HTTP redirect',
    description: 'requests before 2.20.0 sends the Authorization header after a same-host redirect from HTTPS to HTTP.',
  },
  {
    ecosystem: 'pip',
    name: 'fastapi',
    affected: [{ fixed: '0.65.2' }],
    cve: 'CVE-2021-32677',
    severity: 'HIGH',
    title: 'Cross-site request forgery',
    description: 'FastAPI before 0.65.2 parses JSON sent as text/plain, which lets browsers skip the CORS preflight.',
  },
];

interface LockedPackage {
  version?: string;
  license?: string;
}

interface NpmLockfile {
  /** Lockfile v2 and v3, keyed by path such as "node_modules/lodash" */
  packages?: Record<string, LockedPackage>;
  /** Lockfile v1, keyed by package name */
  dependencies?: Record<string, LockedPackage>;
}

function parentDir(path: string): string {
  return path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '';
}

function parseNpmLockfiles(files: ProjectFileEntry[]): Map<string, NpmLockfile> {
  const lockfiles = new Map<string, NpmLockfile>();
  for (const file of files) {
    if (file.path.split('/').pop() !== 'package-lock.json') continue;
    try {
      const lock = JSON.parse(file.content);
      if (lock && typeof lock === 'object') lockfiles.set(parentDir(file.path), lock);
    } catch {
      // Ignore malformed lockfiles
    }
  }
  return lockfiles;
}

/** Finds the installed copy the way Node does: nearest node_modules first, then upwards */
function findLockedPackage(
  lockfiles: Map<string, NpmLockfile>,
  manifestDir: string,
  name: string
): LockedPackage | null {
  for (let lockDir = manifestDir; ; lockDir = parentDir(lockDir)) {
    const lock = lockfiles.get(lockDir);
    if (lock) {
      let dir = lockDir ? manifestDir.slice(lockDir.length + 1) : manifestDir;
      for (;;) {
        const entry = lock.packages?.[`${dir ? `${dir}/` : ''}node_modules/${name}`];
        if (entry?.version) return entry;
        if (!dir) break;
        dir = parentDir(dir);
      }
      const entry = lock.dependencies?.[name];
      if (entry?.version) return entry;
    }
    if (!lockDir) return null;
  }
}

export interface DependenciesAnalysisResult {
  dependencies: DependencyItem[];
  issues: ScanIssue[];
}

export function analyzeDependencies(files: ProjectFileEntry[]): DependenciesAnalysisResult {
  const dependencies: DependencyItem[] = [];
  const issues: ScanIssue[] = [];
  const lockfiles = parseNpmLockfiles(files);

  const addDependency = (dep: {
    ecosystem: Advisory['ecosystem'];
    name: string;
    /** What the manifest asks for */
    declared: string;
    /** What a lockfile says is installed */
    locked?: string;
    /** Version to check, or null when it cannot be determined */
    version: string | null;
    license?: string;
    isDirect: boolean;
    filePath: string;
  }) => {
    const { version } = dep;
    const advisories = version
      ? ADVISORIES.filter(
          (a) => a.ecosystem === dep.ecosystem && a.name === dep.name.toLowerCase() && isVersionAffected(version, a.affected)
        )
      : [];
    const fixedIn = (a: Advisory) => a.affected.map((range) => range.fixed).join(' or ');

    dependencies.push({
      id: `${dep.ecosystem}-${dep.name}`,
      name: dep.name,
      currentVersion: dep.locked || dep.declared || 'unspecified',
      ecosystem: dep.ecosystem,
      isDirect: dep.isDirect,
      license: dep.license,
      vulnerabilities: advisories.map((a) => ({
        cve: a.cve,
        severity: a.severity,
        title: a.title,
        fixedIn: fixedIn(a),
        description: a.description,
      })),
    });

    for (const a of advisories) {
      const found = dep.locked ? `Installed version ${dep.locked}` : `Declared version "${dep.declared}"`;
      issues.push({
        id: `dep-${dep.ecosystem}-${a.cve}-${dep.name}`,
        ruleId: 'DEP-VULN-001',
        title: `Vulnerable Dependency: ${dep.name} (${a.cve})`,
        description: `${a.title}. ${found} is affected; fixed in ${fixedIn(a)}.`,
        category: 'DEPENDENCY',
        severity: a.severity,
        cwe: 'CWE-1395',
        location: { filePath: dep.filePath, startLine: 1, endLine: 1 },
        status: 'OPEN',
        createdAt: new Date().toISOString(),
      });
    }
  };

  for (const file of files) {
    const baseName = file.path.split(/[/\\]/).pop() || '';

    // 1. NPM package.json
    if (baseName === 'package.json') {
      try {
        const pkg = JSON.parse(file.content);
        const allDeps = {
          ...(pkg.dependencies || {}),
          ...(pkg.devDependencies || {}),
        };

        for (const [name, versionSpec] of Object.entries(allDeps)) {
          const declared = String(versionSpec);
          const locked = findLockedPackage(lockfiles, parentDir(file.path), name);
          addDependency({
            ecosystem: 'npm',
            name,
            declared,
            locked: locked?.version,
            version: locked?.version ?? minimumNpmVersion(declared),
            license: typeof locked?.license === 'string' ? locked.license : undefined,
            isDirect: !!pkg.dependencies?.[name],
            filePath: file.path,
          });
        }
      } catch {
        // Ignore malformed JSON
      }
    }

    // 2. Python requirements.txt and Pipfile
    if (baseName === 'requirements.txt' || baseName === 'Pipfile') {
      const isPipfile = baseName === 'Pipfile';
      let inPackages = !isPipfile;

      for (const line of file.content.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (isPipfile && trimmed.startsWith('[')) {
          inPackages = /^\[(?:dev-)?packages\]/.test(trimmed);
          continue;
        }
        if (!inPackages) continue;

        const match = isPipfile
          ? trimmed.match(/^"?([A-Za-z0-9][\w.-]*)"?\s*=\s*(?:\{.*?version\s*=\s*)?"([^"]*)"/)
          : trimmed.match(/^([A-Za-z0-9][\w.-]*)\s*(?:\[[^\]]*\])?\s*([^;#]*)/);
        if (!match) continue;

        const declared = match[2].trim();
        addDependency({
          ecosystem: 'pip',
          name: match[1],
          declared,
          version: minimumPipVersion(declared),
          isDirect: true,
          filePath: file.path,
        });
      }
    }

    // 3. Go go.mod
    if (baseName === 'go.mod') {
      const lines = file.content.split(/\r?\n/);
      let inRequire = false;
      for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed.startsWith('require (')) {
          inRequire = true;
          continue;
        }
        if (inRequire && trimmed === ')') {
          inRequire = false;
          continue;
        }
        if (inRequire || trimmed.startsWith('require ')) {
          const parts = trimmed.replace(/^require\s+/, '').split(/\s+/);
          if (parts[0]) {
            dependencies.push({
              id: `gomod-${parts[0]}`,
              name: parts[0],
              currentVersion: parts[1] || 'unspecified',
              ecosystem: 'gomod',
              isDirect: true,
              vulnerabilities: [],
            });
          }
        }
      }
    }
  }

  return { dependencies, issues };
}
