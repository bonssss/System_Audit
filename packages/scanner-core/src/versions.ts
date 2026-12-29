export interface VersionRange {
  /** First affected version; omitted when every version before the fix is affected */
  introduced?: string;
  /** First version that is not affected */
  fixed: string;
}

interface ParsedVersion {
  release: [number, number, number];
  isPrerelease: boolean;
}

function parseVersion(version: string): ParsedVersion | null {
  const match = version.trim().match(/^[v=\s]*(\d+)(?:\.(\d+))?(?:\.(\d+))?(.*)$/);
  if (!match) return null;
  return {
    release: [Number(match[1]), Number(match[2] ?? 0), Number(match[3] ?? 0)],
    isPrerelease: /^[-.]?(?:a|b|c|rc|alpha|beta|canary|next|dev|pre)[-.\d]*/i.test(match[4]),
  };
}

function compareVersions(a: ParsedVersion, b: ParsedVersion): number {
  for (let i = 0; i < 3; i++) {
    if (a.release[i] !== b.release[i]) return a.release[i] - b.release[i];
  }
  return Number(b.isPrerelease) - Number(a.isPrerelease);
}

export function isVersionAffected(version: string, ranges: VersionRange[]): boolean {
  const parsed = parseVersion(version);
  if (!parsed) return false;
  return ranges.some(({ introduced, fixed }) => {
    const from = introduced ? parseVersion(introduced) : null;
    const until = parseVersion(fixed);
    return (!from || compareVersions(parsed, from) >= 0) && !!until && compareVersions(parsed, until) < 0;
  });
}

/**
 * The lowest version an npm range accepts, or null when the range does not tell which
 * version is used: open-ended (">=1"), "latest", or a git, file or workspace reference.
 */
export function minimumNpmVersion(spec: string): string | null {
  const candidates = spec
    .split('||')
    .map((part) => part.trim().match(/^[\^~=v]*\s*(\d[\w.-]*)/)?.[1])
    .filter((version): version is string => !!version && !!parseVersion(version));
  // Installers prefer the newest alternative, which is conventionally written last
  return candidates.length > 0 ? candidates[candidates.length - 1] : null;
}

/** Same as minimumNpmVersion, for pip specifiers such as "==3.2.1" or "~=3.2,!=3.2.5" */
export function minimumPipVersion(spec: string): string | null {
  for (const part of spec.split(',')) {
    // "<=X" installs X itself when that version exists
    const match = part.trim().match(/^(?:===?|~=|<=)\s*(\d[\w.]*)/);
    if (match) return match[1];
  }
  return null;
}
