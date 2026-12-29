// Functions can be nested, so without a limit a large file would be read again for each of them
const MAX_LINES = 50;

// Strings, comments and regular expressions, whose brackets say nothing about where code ends
const NOT_CODE =
  /(["'`])(?:\\.|(?!\1)[^\\])*\1|\/\/.*|\/\*.*?(?:\*\/|$)|(?<=^\s{0,3}|[=(,:!&|?;{}[]\s{0,3}|return\s)\/(?![*/])(?:\\.|\[(?:\\.|[^\]\\]){0,100}\]|[^/\\[]){1,200}\/[a-z]*/g;

/** Lines without anything that could hold a misleading bracket. Done once per file, because it is slow. */
export function stripNonCode(lines: string[]): string[] {
  return lines.map((line) => line.slice(0, 1_000).replace(NOT_CODE, '""').trim());
}

// The statement goes on when a line ends or the next one starts like this
const UNFINISHED = /(?:=>|[=,(:?&|+*<.-]|\breturn)$/;
const CONTINUES = /^(?:[{.?:)&|+*-]|=>|throws\b|where\b)/;

/** Index of the last line of the function that starts on the given line, at most 50 lines on. Code comes from stripNonCode. */
export function findFunctionEnd(lines: string[], codeLines: string[], start: number): number {
  const last = Math.min(lines.length, start + MAX_LINES) - 1;
  if (/^\s*(?:async\s+)?def\s/.test(lines[start])) return findIndentedEnd(lines, start, last);

  let round = 0; // open ( and [
  let curly = 0;
  let isInBody = false;

  for (let i = start; i <= last; i++) {
    const code = codeLines[i];
    for (let c = 0; c < code.length; c++) {
      const char = code[c];
      if (char === '(' || char === '[') round++;
      else if (char === ')' || char === ']') round--;
      else if (char === '{') {
        // Braces of parameters and of return types such as ": { a: string }" are not the body
        if (curly === 0 && round <= 0 && !/[:|&<,]$/.test(code.slice(Math.max(0, c - 20), c).trimEnd())) isInBody = true;
        curly++;
      } else if (char === '}') {
        curly--;
        if (curly <= 0 && round <= 0 && isInBody) return i;
      } else if (char === ';' && curly === 0 && round <= 0) return i;
      // The function was an argument or a member of something that ends here
      if (round < 0 || curly < 0) return i;
    }
    const next = lines[i + 1]?.trim() ?? '';
    if (code && curly === 0 && round === 0 && !UNFINISHED.test(code) && !CONTINUES.test(next)) return i;
  }
  return last;
}

/** Python: the body is everything that is indented further than its def */
function findIndentedEnd(lines: string[], start: number, last: number): number {
  const indent = lines[start].search(/\S/);
  let end = start;
  for (let i = start + 1; i <= last; i++) {
    const own = lines[i].search(/\S/);
    if (own === -1) continue;
    // A closing bracket belongs to a signature of several lines
    if (own <= indent && !/^\s*[)\]]/.test(lines[i])) break;
    end = i;
  }
  return end;
}
