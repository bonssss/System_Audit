const CODE = 0;
const TEXT = 1;
const COMMENT = 2;

const JS = /\.(?:[cm]?[jt]sx?)$/i;
const C_LIKE = /\.(?:java|kts?|go|rs|cs|php|phtml|swift|scala|c|cc|cpp|h|hpp)$/i;
const PYTHON = /\.pyw?$/i;
const HASH = /(?:\.(?:rb|rake|sh|bash|ya?ml|toml|tf|tfvars|dockerfile)|(?:^|\/)dockerfile[^/]*)$/i;

/**
 * Tells code, text and comments apart, so that a check for eval() can skip a sentence about eval().
 * This is an approximation: anything unclear counts as code, because a missed problem is worse than a false alarm.
 */
export class SourceText {
  /** Whether comments can be told apart in this kind of file. If not, everything counts as code. */
  readonly isKnown: boolean;
  private readonly kinds: Uint8Array;
  private readonly starts: number[] = [0];

  constructor(private readonly content: string, path: string) {
    for (let i = content.indexOf('\n'); i !== -1; i = content.indexOf('\n', i + 1)) this.starts.push(i + 1);
    this.isKnown = [JS, C_LIKE, PYTHON, HASH].some((pattern) => pattern.test(path));
    this.kinds = this.isKnown ? classify(content, path) : new Uint8Array(content.length);
  }

  offsetOf(lineIndex: number, column: number): number {
    return this.starts[lineIndex] + column;
  }

  /** Index of the line that contains this position */
  lineAt(offset: number): number {
    let low = 0;
    let high = this.starts.length - 1;
    while (low < high) {
      const middle = Math.ceil((low + high) / 2);
      if (this.starts[middle] <= offset) low = middle;
      else high = middle - 1;
    }
    return low;
  }

  kindAt(offset: number): 'code' | 'text' | 'comment' {
    const kind = this.kinds[offset];
    return kind === TEXT ? 'text' : kind === COMMENT ? 'comment' : 'code';
  }

  isCode(lineIndex: number, column: number): boolean {
    return this.kinds[this.starts[lineIndex] + column] === CODE;
  }

  isComment(lineIndex: number, column: number): boolean {
    return this.kinds[this.starts[lineIndex] + column] === COMMENT;
  }

  /** The line with everything but its code replaced by spaces, so that columns stay the same */
  codeOf(lineIndex: number): string {
    return this.pick(lineIndex, CODE);
  }

  /** The line with everything but its comments replaced by spaces */
  commentOf(lineIndex: number): string {
    return this.pick(lineIndex, COMMENT);
  }

  /** Whether the pattern matches somewhere on the line starting in code */
  matchesCode(lineIndex: number, line: string, pattern: RegExp): boolean {
    if (line.search(pattern) === -1) return false;
    const all = new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`);
    for (const match of line.matchAll(all)) if (this.isCode(lineIndex, match.index)) return true;
    return false;
  }

  private pick(lineIndex: number, kind: number): string {
    const start = this.starts[lineIndex];
    const end = this.starts[lineIndex + 1] ?? this.content.length;
    const line = this.content.slice(start, end).replace(/[\r\n]+$/, '');
    let result = '';
    for (let from = 0, to = 0; from < line.length; from = to) {
      const isWanted = this.kinds[start + from] === kind;
      while (to < line.length && (this.kinds[start + to] === kind) === isWanted) to++;
      result += isWanted ? line.slice(from, to) : ' '.repeat(to - from);
    }
    return result;
  }
}

function classify(content: string, path: string): Uint8Array {
  const kinds = new Uint8Array(content.length);
  const isJs = JS.test(path);
  const isPython = PYTHON.test(path);
  const hasSlashComments = isJs || C_LIKE.test(path);
  const hasHashComments = !hasSlashComments || /\.ph(?:p|tml)$/i.test(path);
  // Elsewhere ' is for single characters, or for lifetimes in Rust
  const hasSingleQuotes = !hasSlashComments || isJs || hasHashComments;
  const hasBackticks = isJs || /\.go$/i.test(path);
  const hasTripleQuotes = isPython || (hasSlashComments && !isJs);

  const mark = (from: number, to: number, kind: number) => kinds.fill(kind, from, to);
  const lineEnd = (from: number) => {
    const end = content.indexOf('\n', from);
    return end === -1 ? content.length : end;
  };
  // What was looked for without success up to a position, so that it is not looked for again
  const missing = new Map<string, number>();
  /** Position after the closing text, or -1 */
  const findClose = (close: string, from: number, limit: number) => {
    if ((missing.get(close) ?? -1) >= from) return -1;
    let inClass = false;
    for (let i = from; i < limit; i++) {
      const char = content[i];
      if (char === '\\') i++;
      else if (close === '/' && char === '[') inClass = true;
      else if (close === '/' && char === ']') inClass = false;
      else if (!inClass && content.startsWith(close, i)) return i + close.length;
    }
    missing.set(close, limit);
    return -1;
  };

  const templates: number[] = []; // for every open ${, how many braces are open inside it
  let lastCode = -1; // the last character that is code and not a space
  let i = 0;

  /** Marks the text of a template from its ` or } to the next ${ or `, and returns where code goes on */
  const readTemplate = (from: number): number => {
    let end = from + 1;
    while (end < content.length && content[end] !== '`' && !(isJs && content.startsWith('${', end))) end += isJs && content[end] === '\\' ? 2 : 1;
    end = Math.min(end, content.length);
    mark(from + 1, end, TEXT);
    if (content[end] === '`') return end + 1;
    if (end < content.length) templates.push(0);
    return Math.min(content.length, end + 2);
  };

  while (i < content.length) {
    const char = content[i];

    if (hasSlashComments && char === '/' && content[i + 1] === '/') {
      const end = lineEnd(i);
      mark(i, end, COMMENT);
      i = end;
      continue;
    }
    if (hasSlashComments && char === '/' && content[i + 1] === '*') {
      const end = content.indexOf('*/', i + 2);
      if (end === -1) break;
      mark(i, end + 2, COMMENT);
      i = end + 2;
      continue;
    }
    if (hasHashComments && char === '#' && (i === 0 || /\s/.test(content[i - 1]))) {
      const end = lineEnd(i);
      mark(i, end, COMMENT);
      i = end;
      continue;
    }

    let end = -1;
    if (char === '"' || char === "'") {
      const triple = char.repeat(3);
      if (hasTripleQuotes && content.startsWith(triple, i)) end = findClose(triple, i + 3, content.length);
      else if (char === '"' || hasSingleQuotes) end = findClose(char, i + 1, lineEnd(i));
      else if (content[i + 2] === "'" && content[i + 1] !== '\\') end = i + 3;
      else if (content[i + 1] === '\\' && content[i + 3] === "'") end = i + 4;
    } else if (isJs && char === '/' && startsRegex(content, lastCode)) {
      end = findClose('/', i + 1, lineEnd(i));
    }
    if (end !== -1) {
      mark(i + 1, end - 1, TEXT);
      lastCode = end - 1;
      i = end;
      continue;
    }

    if (hasBackticks && char === '`') {
      i = readTemplate(i);
      lastCode = i - 1;
      continue;
    }
    if (templates.length) {
      if (char === '{') templates[templates.length - 1]++;
      else if (char === '}' && templates[templates.length - 1]-- === 0) {
        templates.pop();
        i = readTemplate(i);
        lastCode = i - 1;
        continue;
      }
    }
    if (char > ' ') lastCode = i;
    i++;
  }
  return kinds;
}

/** A slash after a value divides; anywhere else it starts a regular expression */
function startsRegex(content: string, lastCode: number): boolean {
  if (lastCode === -1 || '=(,:!&|?;{[+*%~^<'.includes(content[lastCode])) return true;
  return /(?:=>|\b(?:return|typeof|case|in|of|do|else|void|delete|await|yield))$/.test(content.slice(Math.max(0, lastCode - 9), lastCode + 1));
}
