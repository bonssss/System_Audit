import { ScanIssue } from '@ai-scanner/shared';

export interface SecretPattern {
  name: string;
  pattern: RegExp;
  minEntropy?: number;
  severity: 'CRITICAL' | 'HIGH';
  /** The match only marks where a secret is, so there is nothing to mask */
  isMarker?: boolean;
}

const SECRET_PATTERNS: SecretPattern[] = [
  {
    name: 'AWS Access Key ID',
    pattern: /\b(AKIA[0-9A-Z]{16})\b/g,
    severity: 'CRITICAL',
  },
  {
    name: 'AWS Secret Key',
    pattern: /(?:aws_secret_access_key|aws_sec_key|aws_secret)\s*[:=]\s*['"]([A-Za-z0-9/+=]{40})['"]/gi,
    severity: 'CRITICAL',
  },
  {
    name: 'Stripe API Key',
    pattern: /\b(sk_live_[0-9a-zA-Z]{24,99})\b/g,
    severity: 'CRITICAL',
  },
  {
    name: 'GitHub Personal Access Token',
    pattern: /\b(ghp_[0-9a-zA-Z]{36}|github_pat_[0-9a-zA-Z_]{82})\b/g,
    severity: 'CRITICAL',
  },
  {
    name: 'Slack Bot Token / Webhook',
    pattern: /\b(xoxb-[0-9]{11,13}-[0-9]{11,13}-[a-zA-Z0-9]{24}|https:\/\/hooks\.slack\.com\/services\/T[0-9A-Z]+\/B[0-9A-Z]+\/[0-9a-zA-Z]+)\b/g,
    severity: 'HIGH',
  },
  {
    name: 'Private Cryptographic Key',
    pattern: /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/g,
    severity: 'CRITICAL',
    isMarker: true,
  },
  {
    name: 'Database Connection String with Credentials',
    pattern: /(?:postgres|postgresql|mysql|mongodb(?:\+srv)?):\/\/[^:\s]+:[^@\s]+@[a-zA-Z0-9.-]+:[0-9]+\/[a-zA-Z0-9_]+/gi,
    severity: 'CRITICAL',
  },
  {
    name: 'Hardcoded JWT Token',
    pattern: /\beyJ[A-Za-z0-9-_=]+\.[A-Za-z0-9-_=]+\.[A-Za-z0-9-_.+/=]+\b/g,
    severity: 'HIGH',
  },
  {
    name: 'Generic Hardcoded Password Assignment',
    pattern: /(?:password|passwd|secret|api_key|apikey|auth_token)\s*[:=]\s*['"]([^'"\s]{8,})['"]/gi,
    minEntropy: 3.2,
    severity: 'HIGH',
  },
];

// Values in .env files are usually unquoted, which the general pattern above requires
const ENV_FILE_PATTERN: SecretPattern = {
  name: 'Secret in Environment File',
  pattern:
    /^\s*(?:export\s+)?(?!NEXT_PUBLIC_|VITE_|REACT_APP_)\w*(?:PASSWORD|PASSWD|SECRET|TOKEN|API_?KEY|PRIVATE_KEY|ACCESS_KEY|ENCRYPTION_KEY)\w*\s*=\s*['"]?(?!https?:)([^'"\s#]{8,})/gi,
  minEntropy: 3,
  severity: 'HIGH',
};

// Files that show which settings exist, such as .env.example
const EXAMPLE_FILE = /\.(?:example|sample|template|dist)$/i;
const CONNECTION_LOGIN = /:\/\/([^:\s]+):([^@\s]+)@/;
const SAMPLE_PASSWORD = /^(?:pass(?:word|wd)?|secret|postgres|mysql|mongo|root|admin|user|test|dev|x+|\*+|1234\d*)$/i;

/** A database address whose password is clearly made up: a word such as "password", or the user name again */
function isSampleLogin(value: string): boolean {
  const [, user, password] = value.match(CONNECTION_LOGIN) ?? [];
  return password !== undefined && (password === user || SAMPLE_PASSWORD.test(password));
}

function isEnvFile(filePath: string): boolean {
  const name = filePath.split(/[/\\]/).pop() || '';
  return /^\.env(?:\.|$)|\.env$/i.test(name) && !EXAMPLE_FILE.test(name);
}

const PLACEHOLDER = /placeholder|example|your[_-]|change[_-]?me|<|\$|process\.env/i;

function maskSecret(value: string): string {
  if (value.length >= 20) return `${value.slice(0, 4)}...${value.slice(-3)}`;
  return `${value.slice(0, 2)}******`;
}

export function calculateShannonEntropy(str: string): number {
  const map: Record<string, number> = {};
  for (let i = 0; i < str.length; i++) {
    const c = str[i];
    map[c] = (map[c] || 0) + 1;
  }
  let entropy = 0;
  for (const c in map) {
    const p = map[c] / str.length;
    entropy -= p * Math.log2(p);
  }
  return entropy;
}

export function detectSecrets(content: string, filePath: string): ScanIssue[] {
  const issues: ScanIssue[] = [];
  // Skip binary/minified files, lock files, and documentation
  if (filePath.endsWith('.lock') || filePath.endsWith('.min.js') || filePath.endsWith('.map') || filePath.endsWith('.md')) {
    return issues;
  }

  const lines = content.split(/\r?\n/);

  const isExample = EXAMPLE_FILE.test(filePath);
  const patterns = isEnvFile(filePath) ? [...SECRET_PATTERNS, ENV_FILE_PATTERN] : SECRET_PATTERNS;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineNum = i + 1;
    const found: { rule: SecretPattern; value: string }[] = [];

    for (const rule of patterns) {
      for (const match of line.matchAll(rule.pattern)) {
        const value = match[1] || match[0];
        if (PLACEHOLDER.test(value)) continue;
        if (isExample && isSampleLogin(value)) continue;
        if (rule.minEntropy && calculateShannonEntropy(value) < rule.minEntropy) continue;
        // Specific patterns come first; do not report the same value again as a generic one
        if (found.some((f) => f.value.includes(value) || value.includes(f.value))) continue;
        found.push({ rule, value });
      }
    }

    // Findings are stored and exported, so they must not contain the secrets themselves
    let snippet = line.trim();
    for (const { rule, value } of found) {
      if (!rule.isMarker) snippet = snippet.split(value).join(maskSecret(value));
    }

    for (const { rule, value } of found) {
      issues.push({
        id: `sec-secret-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        ruleId: 'SEC-SECRET-001',
        title: `Hardcoded Secret Detected: ${rule.name}`,
        description: `A potentially sensitive hardcoded secret (${rule.name}) was detected${rule.isMarker ? '' : `: \`${maskSecret(value)}\``}`,
        category: 'SECURITY',
        severity: rule.severity,
        cwe: 'CWE-798',
        owaspCategory: 'A07:2021-Identification and Authentication Failures',
        location: {
          filePath,
          startLine: lineNum,
          endLine: lineNum,
          snippet,
        },
        status: 'OPEN',
        createdAt: new Date().toISOString(),
      });
    }
  }

  return issues;
}
