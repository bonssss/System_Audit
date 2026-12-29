import { stripNonCode } from './function-end';

export interface CognitiveComplexityResult {
  cognitiveComplexity: number;
  maxNestingDepth: number;
  deepNestingLocations: {
    line: number;
    depth: number;
    snippet: string;
  }[];
}

// Deeper than this is reported
const MAX_DEPTH = 4;

/** Counts how deep conditions and loops are inside each other. Functions, objects and try blocks add nothing. */
export function calculateCognitiveComplexity(content: string, isPython = false): CognitiveComplexityResult {
  const lines = content.split(/\r?\n/);
  const result: CognitiveComplexityResult = { cognitiveComplexity: 0, maxNestingDepth: 0, deepNestingLocations: [] };

  const enter = (depth: number, index: number) => {
    result.cognitiveComplexity += depth;
    result.maxNestingDepth = Math.max(result.maxNestingDepth, depth);
    if (depth > MAX_DEPTH && result.deepNestingLocations.at(-1)?.line !== index + 1) {
      result.deepNestingLocations.push({ line: index + 1, depth, snippet: lines[index].trim() });
    }
  };
  if (isPython) findPythonBlocks(lines, enter);
  else findBraceBlocks(lines, enter);

  for (const line of lines) result.cognitiveComplexity += line.match(/&&|\|\|/g)?.length ?? 0;
  return result;
}

type Enter = (depth: number, lineIndex: number) => void;

const TOKEN = /(?<![.$\w])(?:if|else|for|foreach|while|do|switch|match)\b(?!\s*[:=,)])|[(){};]/g;
// A new declaration at the very left is outside everything, so earlier counting mistakes end here
const TOP_LEVEL = /^(?:export|import|async|function|class|const|let|var|interface|type|func|fn|public|private|package)\b/;

function findBraceBlocks(lines: string[], enter: Enter) {
  const codeLines = stripNonCode(lines);
  let blocks: boolean[] = []; // for every open brace, whether it belongs to a condition or loop
  let depth = 0;
  let round = 0;
  // The condition or loop whose brace is still to come
  let waiting: { round: number; hasBrackets: boolean } | null = null;

  for (const [index, code] of codeLines.entries()) {
    if (code.startsWith('*')) continue; // inside a comment
    if (TOP_LEVEL.test(lines[index])) {
      blocks = [];
      depth = 0;
      round = 0;
      waiting = null;
    }
    for (const match of code.matchAll(TOKEN)) {
      const token = match[0];
      if (token === '(') round++;
      else if (token === ')') round--;
      else if (token === ';') {
        // "if (x) y();" has no block. In Go, "for i := 0; i < n; i++ {" still gets one.
        if (waiting?.hasBrackets && waiting.round === round) waiting = null;
      } else if (token === '{') {
        const isControl = waiting !== null && waiting.round === round;
        if (isControl) {
          waiting = null;
          depth++;
        }
        blocks.push(isControl);
      } else if (token === '}') {
        if (blocks.pop()) depth--;
      } else {
        waiting = { round, hasBrackets: /^\s*\(/.test(code.slice(match.index + token.length, match.index + token.length + 10)) };
        // An else is as deep as its if, which was counted already
        if (token !== 'else') enter(depth + 1, index);
      }
    }
    if (waiting && !waiting.hasBrackets && waiting.round === round && !/\b(?:else|do)$/.test(code)) waiting = null;
  }
}

const PYTHON_BLOCK = /^(?:(if|for|while|match|async for)\b.*|(?:elif\b.*|else\s*)):\s*(?:#.*)?$/;

function findPythonBlocks(lines: string[], enter: Enter) {
  const indents: number[] = [];
  for (const [index, line] of lines.entries()) {
    const text = line.trim();
    if (!text || text.startsWith('#')) continue;
    const indent = line.search(/\S/);
    while (indents.length && indents[indents.length - 1] >= indent) indents.pop();
    const block = text.match(PYTHON_BLOCK);
    if (!block) continue;
    indents.push(indent);
    if (block[1]) enter(indents.length, index);
  }
}

export function calculateMaintainabilityIndex(
  linesOfCode: number,
  cyclomaticComplexity: number,
  commentPercentage: number
): number {
  if (linesOfCode <= 0) return 100;
  // Standard Coleman-Liau / SEI derivative formula
  // MI = 171 - 5.2 * ln(Halstead Volume approx) - 0.23 * (Cyclomatic) - 16.2 * ln(LOC) + 50 * sin(sqrt(2.4 * CommentPercentage))
  const loc = Math.max(1, linesOfCode);
  const cc = Math.max(1, cyclomaticComplexity);
  const cp = Math.min(100, Math.max(0, commentPercentage)) / 100;

  const rawMi = 171 - 16.2 * Math.log(loc) - 0.23 * cc + 10 * cp;
  const normalized = Math.max(0, Math.min(100, Math.round((rawMi * 100) / 171)));
  return normalized;
}
