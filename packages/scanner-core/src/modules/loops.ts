import { SourceText } from '@ai-scanner/shared';

export interface Loop {
  line: number;
  /** 1 for a loop that is not inside another */
  depth: number;
  /** Line of the outermost loop around this one, or its own */
  outermost: number;
}

export interface LoopMap {
  loops: Loop[];
  /** Whether a position is inside a loop. The first line of a loop is outside it, up to where its body starts. */
  isInLoop: (lineIndex: number, column: number) => boolean;
}

/** From a position on, how many loops are open */
type Change = { column: number; depth: number };

export function findLoops(source: SourceText, lineCount: number, path: string): LoopMap {
  const loops: Loop[] = [];
  const changes: Change[][] = [];
  const depthAtStart: number[] = [];
  const read = /\.py$/i.test(path) ? readPython : /\.(?:rb|rake|sh|bash)$/i.test(path) ? readWords : readBrackets(!/\.[cm]?[jt]sx?$/i.test(path));

  let depth = 0;
  const readLine = read(loops);
  for (let i = 0; i < lineCount; i++) {
    changes[i] = readLine(source.codeOf(i), i);
    depthAtStart[i] = changes[i][0]?.column === 0 ? changes[i][0].depth : depth;
    depth = changes[i].at(-1)?.depth ?? depth;
  }

  return {
    loops,
    isInLoop: (lineIndex, column) => (changes[lineIndex].filter((c) => c.column <= column).at(-1)?.depth ?? depthAtStart[lineIndex]) > 0,
  };
}

type Reader = (loops: Loop[]) => (code: string, index: number) => Change[];

/** Python: a loop lasts as long as the lines are indented further than its first one */
const readPython: Reader = (loops) => {
  let open: { indent: number; line: number }[] = [];
  return (code, index) => {
    const indent = code.search(/\S/);
    if (indent === -1) return [];
    open = open.filter((loop) => loop.indent < indent);
    const result = [{ column: 0, depth: open.length }];
    const text = code.trim();
    if (/^(?:(?:async\s+)?for\s.+\sin\b|while\b)/.test(text)) {
      loops.push({ line: index + 1, depth: open.length + 1, outermost: open[0]?.line ?? index + 1 });
      open.push({ indent, line: index + 1 });
      result.push({ column: code.length, depth: open.length });
    }
    return result;
  };
};

/** Ruby and shell: loops end with a word. "if" ends with the same one in Ruby, so this may end a loop early. */
const readWords: Reader = (loops) => {
  const open: number[] = [];
  return (code, index) => {
    if (/^\s*(?:end|done)\b/.test(code)) open.pop();
    const result = [{ column: 0, depth: open.length }];
    if (/^\s*(?:for\s+\w+\s+in|while)\b/.test(code) && !/\bdone\b/.test(code)) {
      loops.push({ line: index + 1, depth: open.length + 1, outermost: open[0] ?? index + 1 });
      open.push(index + 1);
      result.push({ column: code.length, depth: open.length });
    }
    return result;
  };
};

const TOKEN = /(?<![.$\w])(?:for|foreach|while)\b(?!\s*[:=,)])|\.(?:forEach|map|flatMap)\s*\(|[(){};]/g;

/** Everything else: "for" lasts for its { block }, and "list.map(" until its bracket closes */
const readBrackets = (canOmitBrackets: boolean): Reader => (loops) => {
  const brackets: { isRound: boolean; loopLine: number }[] = []; // loopLine is 0 for brackets of anything else
  const open: number[] = [];
  let round = 0;
  // The for or while whose { is still to come
  let waiting: { line: number; round: number; hasBrackets: boolean } | null = null;

  return (code, index) => {
    const result: Change[] = [];
    const start = (line: number, isRound: boolean, column: number) => {
      loops.push({ line, depth: open.length + 1, outermost: open[0] ?? line });
      brackets.push({ isRound, loopLine: line });
      open.push(line);
      result.push({ column, depth: open.length });
    };

    for (const match of code.matchAll(TOKEN)) {
      const token = match[0];
      const next = match.index + token.length;
      if (token.startsWith('.')) {
        round++;
        start(index + 1, true, next);
      } else if (token === '(') {
        round++;
        brackets.push({ isRound: true, loopLine: 0 });
      } else if (token === '{') {
        if (waiting?.round === round) {
          start(waiting.line, false, next);
          waiting = null;
        } else brackets.push({ isRound: false, loopLine: 0 });
      } else if (token === ')' || token === '}') {
        // Ignore a bracket that does not fit, so that one unclear line does not upset the rest
        if (brackets.at(-1)?.isRound !== (token === ')')) continue;
        if (token === ')') round--;
        if (brackets.pop()!.loopLine) {
          open.pop();
          result.push({ column: match.index, depth: open.length });
        }
      } else if (token === ';') {
        // "for (x of y) z();" has no block. In Go, "for i := 0; i < n; i++ {" still gets one.
        if (waiting?.hasBrackets && waiting.round === round) waiting = null;
      } else {
        const hasBrackets = /^\s*(?:await\s*)?\(/.test(code.slice(next, next + 20));
        // Without brackets it is only a word in JavaScript, such as in <p>Results for {name}</p>
        if (hasBrackets || canOmitBrackets) waiting = { line: index + 1, round, hasBrackets };
      }
    }
    if (waiting && !waiting.hasBrackets && waiting.round === round) waiting = null;
    return result;
  };
};
