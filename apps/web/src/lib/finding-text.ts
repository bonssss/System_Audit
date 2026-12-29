import { ScanIssue, STANDARD_RULES } from '@ai-scanner/shared';

export interface FindingText {
  title: string;
  why: string;
  fix: string;
  /** General JavaScript example, not a patch for the scanned file */
  example?: string;
}

type Finding = Pick<ScanIssue, 'ruleId' | 'title' | 'description' | 'cwe' | 'location'>;

/** Text between the first pair of backticks in a scanner title, such as a function name */
const quoted = (text: string) => text.match(/`([^`]+)`/)?.[1];
const afterColon = (text: string) => text.split(': ').slice(1).join(': ');

/**
 * Plain-English wording for every rule. It is applied when a finding is shown rather than
 * when it is saved, so scans that were made before this text existed get it too.
 */
const TEXT: Record<string, (f: Finding) => FindingText> = {
  'SEC-SQLI-001': () => ({
    title: 'Database query may be open to SQL injection',
    why: 'Text is added straight into the query. If any of it comes from a user, they could read, change or delete data.',
    fix: 'Pass the values as parameters, so the database never treats them as part of the query.',
    example: "db.query('SELECT * FROM orders WHERE user_id = $1', [userId])",
  }),
  'SEC-XSS-001': () => ({
    title: 'Raw HTML is put on the page',
    why: 'If any of this HTML comes from a user, it can run code in other visitors’ browsers and act as them.',
    fix: 'Show it as plain text. If you need HTML, clean it first with a library such as DOMPurify.',
    example: 'DOMPurify.sanitize(html)',
  }),
  'SEC-SECRET-001': (f) => ({
    title: ['Secret saved in the code', afterColon(f.title).replace(/^Secret in /, '')].filter(Boolean).join(': '),
    why: 'Anyone who can see this code can use the secret. If it was committed, it also stays in the Git history after you delete the line.',
    fix: 'Create a new secret and turn off this one. Then keep the new one in your hosting settings, not in the code.',
    example: 'const apiKey = process.env.API_KEY;',
  }),
  'SEC-CMDI-001': (f) =>
    f.cwe === 'CWE-95'
      ? {
          title: 'Text is run as code (eval)',
          why: 'If a user can influence this text, they can run anything they like in your app.',
          fix: 'Avoid eval and new Function. Use JSON.parse for data, or a lookup table to choose what to run.',
          example: 'const data = JSON.parse(text);',
        }
      : {
          title: 'System command may be open to injection',
          why: 'The command runs through a shell. If any of it comes from a user, they could run their own commands on your server.',
          fix: 'Call the program directly and pass its arguments as a list, without a shell.',
          example: "execFile('convert', [inputPath, outputPath])",
        },
  'SEC-SSRF-001': () => ({
    title: 'Visitors can choose which address the server requests',
    why: 'Someone could make your server fetch private addresses inside your network.',
    fix: 'Only allow addresses from a fixed list of hosts you trust.',
    example: "if (!ALLOWED_HOSTS.includes(new URL(url).hostname)) throw new Error('Host not allowed');",
  }),
  'SEC-PATH-001': () => ({
    title: 'Visitors may be able to reach files outside the intended folder',
    why: 'A name such as ../../.env could leave the folder and expose private files.',
    fix: 'Keep only the file name and drop any folders from the request.',
    example: 'path.join(UPLOAD_DIR, path.basename(String(name)))',
  }),
  'SEC-DESER-001': () => ({
    title: 'Loading this data can run code',
    why: 'A file or message made by an attacker could run commands as soon as it is loaded.',
    fix: 'Use JSON for data you did not create yourself. For YAML in Python, use yaml.safe_load.',
  }),
  'SEC-CRYPTO-001': (f) =>
    f.cwe === 'CWE-338'
      ? {
          title: 'Predictable random value used for something secret',
          why: 'This kind of random number can be guessed, so tokens and passwords made with it can be too.',
          fix: 'Use a random generator made for security.',
          example: "crypto.randomBytes(32).toString('hex')",
        }
      : {
          title: 'Outdated hash (MD5 or SHA-1)',
          why: 'These hashes are broken, so they can’t protect passwords or prove that a file is unchanged.',
          fix: 'Use SHA-256 for checksums and bcrypt or Argon2 for passwords.',
          example: "crypto.createHash('sha256').update(data).digest('hex')",
        },
  'SEC-CORS-001': () => ({
    title: 'Any website can call this API from a browser',
    why: 'That’s fine for public data. For private data, other sites may be able to read it.',
    fix: 'List the websites that are allowed instead of allowing all of them.',
    example: "cors({ origin: ['https://example.com'] })",
  }),
  'DEP-VULN-001': (f) => {
    const [, name, cve] = f.title.match(/^Vulnerable Dependency: (.+) \(([^)]+)\)$/) ?? [];
    const fixedIn = f.description.match(/fixed in (.+)\.$/)?.[1];
    return {
      title: name ? `${name} has a known security problem (${cve})` : f.title,
      why: f.description,
      fix: fixedIn
        ? `Update to ${fixedIn} or later, then test the parts of your app that use it.`
        : 'Update to a fixed version, then test the parts of your app that use it.',
    };
  },
  'API-AUTH-001': (f) => ({
    title: quoted(f.title) ? `${quoted(f.title)} may not check who is calling` : 'API route may not check who is calling',
    why: 'This route changes data, and no sign-in check was found. If there is none, anyone can call it.',
    fix: 'Check that the user is signed in and allowed to do this. If the check happens elsewhere, mark this as not a problem.',
  }),
  'DOCK-TAG-001': () => ({
    title: 'Docker image has no fixed version',
    why: 'The image can change between builds, so a build that works today may break tomorrow.',
    fix: 'Name an exact version, such as node:20-alpine, instead of latest.',
  }),
  'DOCK-CURL-001': () => ({
    title: 'Script is downloaded and run without checking it',
    why: 'If the download is ever tampered with, the changed script runs in your build.',
    fix: 'Install from a package manager, or download the file and check its checksum before you run it.',
  }),
  'DOCK-SECRET-001': () => ({
    title: 'Secret saved in the Dockerfile',
    why: 'Anyone who gets the image can read the value from it.',
    fix: 'Create a new secret and pass it when the container starts, not when it is built.',
  }),
  'DOCK-ROOT-001': () => ({
    title: 'Docker container runs as root',
    why: 'If someone breaks into the app, they have full control inside the container.',
    fix: 'Switch to a normal user before the start command, for example with USER node in Node images.',
  }),
  'K8S-PRIVILEGED-001': () => ({
    title: 'Kubernetes container has full access to its host',
    why: 'Someone who breaks into the container could take over the whole machine.',
    fix: 'Remove privileged: true and grant only the specific permissions it needs.',
  }),
  'K8S-HOSTPATH-001': () => ({
    title: 'Kubernetes pod can reach files on its host',
    why: 'The container can read or change files that belong to the machine it runs on.',
    fix: 'Use a persistent volume instead of hostPath.',
  }),
  'K8S-READONLY-001': () => ({
    title: 'Kubernetes container can change its own files',
    why: 'An attacker who gets in could replace program files or leave tools behind.',
    fix: 'Set readOnlyRootFilesystem: true and mount a volume for folders that need writing.',
  }),
  'PERF-NESTEDLOOP-001': () => ({
    title: 'Loops inside loops may get slow',
    why: 'The work multiplies with each level, so this slows down sharply as the data grows.',
    fix: 'Build a Map or Set first and look values up in it instead of looping again.',
    example: 'const byId = new Map(items.map((item) => [item.id, item]));',
  }),
  'PERF-NPLUS1-001': () => ({
    title: 'Database query runs inside a loop',
    why: 'Every item adds another query, so the page slows down as your data grows.',
    fix: 'Load everything you need in one query before the loop.',
    example: 'prisma.post.findMany({ where: { authorId: { in: userIds } } })',
  }),
  'PERF-SYNCIO-001': () => ({
    title: 'This call makes every other request wait',
    why: 'In a server, nothing else can run until it finishes. In a one-off script that’s fine.',
    fix: 'Use the version that doesn’t block, with await.',
    example: "const text = await fs.promises.readFile(path, 'utf8');",
  }),
  'PERF-UNBOUND-001': () => ({
    title: 'Query loads a whole table',
    why: 'It works while the table is small, but can run out of memory once it is large.',
    fix: 'Set a limit and load the rest page by page.',
    example: 'prisma.order.findMany({ take: 50 })',
  }),
  'DB-INDEX-001': (f) => ({
    title: quoted(f.title) ? `${quoted(f.title)} has no database index` : 'Database field has no index',
    why: 'Looking up records by this field gets slow once the table is large.',
    fix: 'Add an index on the field.',
  }),
  'ARCH-CIRCULAR-001': (f) => ({
    title: ['Files import each other in a circle', afterColon(f.title).replace(/ ➔ /g, ' → ')].filter(Boolean).join(': '),
    why: 'One of the files can load before the other is ready, which causes confusing “undefined” errors.',
    fix: 'Move the code they share into a separate file that both can import.',
  }),
  'ARCH-LAYER-001': (f) => ({
    title: 'Code reaches into a part of the app it shouldn’t',
    why: `${f.description} Links like this make later changes harder.`,
    fix: 'Move the shared code to a lower layer, or pass in what is needed.',
  }),
  'QUAL-LONGMETHOD-001': (f) => ({
    title: quoted(f.title) ? `${quoted(f.title)} has many branches` : 'Function has many branches',
    why: 'The more paths a function has, the easier it is to miss one when you change or test it.',
    fix: 'Split it into smaller functions, and return early for simple cases.',
  }),
  'QUAL-DEEPNEST-001': () => ({
    title: 'Deeply nested conditions',
    why: 'Code nested this deeply is hard to follow, so mistakes are easy to miss.',
    fix: 'Return early for simple cases, or move the inner part into its own function.',
  }),
  'QUAL-GODCLASS-001': (f) => {
    if (f.title.startsWith('Critically Low Maintainability')) {
      return {
        title: 'File is hard to maintain',
        why: 'It is long and has many branches, so changes take longer and are riskier.',
        fix: 'Split it into smaller files, starting with the parts you change most often.',
      };
    }
    if (f.title.startsWith('Large File')) {
      return {
        title: 'File is very long',
        why: `${f.description} Long files are hard to search and change safely.`,
        fix: 'Split it by topic into smaller files.',
      };
    }
    return {
      title: quoted(f.title) ? `${quoted(f.title)} does too many things` : 'Class does too many things',
      why: 'A change to one part of a large class can easily break another.',
      fix: 'Move groups of related methods into their own classes.',
    };
  },
  'QUAL-DEADCODE-001': () => ({
    title: 'This code can never run',
    why: 'It comes after a return or throw. It may be left over, or a sign that something was meant to happen first.',
    fix: 'Delete it, or move it above the return if it should run.',
  }),
  'QUAL-MAGICNUM-001': () => ({
    title: 'Number without a name',
    why: 'The next reader can’t tell what the number means or where else it is used.',
    fix: 'Give it a name.',
    example: 'const MAX_RETRIES = 5;',
  }),
  'QUAL-BADNAME-001': () => ({
    title: 'One-letter variable name',
    why: 'It doesn’t say what the value is.',
    fix: 'Use a name that describes the value.',
  }),
  'QUAL-DUP-001': (f) => {
    const lines = f.title.match(/\((\d+) lines\)/)?.[1];
    return {
      title: lines ? `The same ${lines} lines appear in two places` : 'The same code appears in two places',
      why: `${f.description.replace(/`/g, '')} A bug fixed in one copy is easy to miss in the other.`,
      fix: 'Keep one shared function and use it in both places.',
    };
  },
  'TEST-SKIP-001': () => ({
    title: 'A test is switched off',
    why: 'Whatever it checked can now break without anyone noticing.',
    fix: 'Fix the test and turn it on again, or delete it if it is no longer needed.',
  }),
  'TEST-MISSING-001': () => ({
    title: 'No automated tests found',
    why: 'Without tests, you only find out that a change broke something when you or a user runs into it.',
    fix: 'Start with one test for the part that would hurt most if it broke, such as sign-in or payments.',
  }),
  'GIT-IGNORE-001': () => ({
    title: 'No .gitignore file',
    why: 'Secrets, installed packages and build files can end up in Git by accident.',
    fix: 'Add a .gitignore that lists at least .env, node_modules and your build folder.',
  }),
  'DOC-README-001': () => ({
    title: 'No README file',
    why: 'New people, and you in six months, won’t know how to run the project.',
    fix: 'Add a README that says what the project does and how to start it.',
  }),
  'DOC-FIXME-001': () => ({
    title: 'Unfinished work marked FIXME',
    why: 'Someone left a note that this code is broken or incomplete.',
    fix: 'Fix it, or move it to your task list so it isn’t forgotten.',
  }),
  'DOC-TODO-001': () => ({
    title: 'Unfinished work marked in a comment',
    why: 'Notes like this are easy to forget once the file is closed.',
    fix: 'Do it now, or move it to your task list.',
  }),
};

const AREAS = [
  { title: 'Security', prefixes: ['SEC', 'API', 'DEP'] },
  { title: 'Docker and Kubernetes', prefixes: ['DOCK', 'K8S'] },
  { title: 'Speed', prefixes: ['PERF', 'DB'] },
  { title: 'Code that’s hard to change', prefixes: ['QUAL', 'ARCH'] },
  { title: 'Project basics', prefixes: ['TEST', 'DOC', 'GIT'] },
];

/** Every check in general terms, without the details of one finding */
export function listChecks() {
  const checks = Object.keys(TEXT).map((id) => {
    const { title, why, fix } = TEXT[id]({
      ruleId: id,
      title: id === 'DEP-VULN-001' ? 'Package with a known security problem' : '',
      description: id === 'DEP-VULN-001' ? 'A flaw in a package you use is a flaw in your app.' : '',
      location: { filePath: '', startLine: 1, endLine: 1 },
    });
    return { id, title, why: why.trim(), fix };
  });
  return AREAS.map(({ title, prefixes }) => ({
    title,
    checks: checks.filter(({ id }) => prefixes.includes(id.split('-')[0])),
  }));
}

export function hasPlainText(ruleId: string): boolean {
  return Object.hasOwn(TEXT, ruleId);
}

export function describeFinding(finding: Finding): FindingText {
  if (hasPlainText(finding.ruleId)) {
    const text = TEXT[finding.ruleId](finding);
    // The examples are JavaScript, so they would mislead in other languages
    return /\.[cm]?[jt]sx?$/i.test(finding.location.filePath) ? text : { ...text, example: undefined };
  }
  const rule = STANDARD_RULES[finding.ruleId];
  return {
    title: finding.title,
    why: rule?.explanation ?? finding.description,
    fix: rule?.recommendation ?? 'Check this line and decide whether it needs a change.',
  };
}

/** Findings about a whole file or project are saved as line 1 without a quoted line */
export function describeLocation({ filePath, startLine, snippet }: ScanIssue['location']): string {
  if (filePath === 'root') return 'Whole project';
  return startLine > 1 || snippet ? `${filePath}:${startLine}` : filePath;
}

export function isOpenFinding({ status }: Pick<ScanIssue, 'status'>): boolean {
  return status === 'OPEN' || status === 'CONFIRMED';
}

const problems = (n: number, kind: string) => `${n} ${kind} problem${n === 1 ? '' : 's'}`;

export function scanHeadline(issues: Pick<ScanIssue, 'severity' | 'status'>[]): string {
  if (issues.length === 0) return 'No problems found';
  const open = issues.filter(isOpenFinding);
  const count = (severity: string) => open.filter((i) => i.severity === severity).length;
  if (count('CRITICAL')) return `Fix ${problems(count('CRITICAL'), 'critical')} before you ship`;
  if (count('HIGH')) return `Nothing critical, but ${problems(count('HIGH'), 'high-risk')} to fix`;
  if (open.length) return 'Nothing urgent to fix';
  return issues.every((i) => i.status === 'IN_TESTS') ? 'No problems found outside the tests' : 'All findings dealt with';
}
