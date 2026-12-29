import { Severity, SourceText } from '@ai-scanner/shared';

export interface SqlFinding {
  /** Index of the line where the SQL starts, and of the last line that adds a variable to it */
  startLine: number;
  endLine: number;
  severity: Severity;
}

const KEYWORD = /\b(?:SELECT|INSERT|UPDATE|DELETE|DROP|ALTER|select|insert|update|delete|drop|alter)(?=\s|$|["'])/g;
const STATEMENT =
  /\b(?:SELECT\s[\s\S]*\bFROM\b|select\s[\s\S]*\bfrom\b|INSERT\s+INTO\b|insert\s+into\b|UPDATE\s+\S+\s+SET\b|update\s+\S+\s+set\b|DELETE\s+FROM\b|delete\s+from\b|(?:DROP|ALTER)\s+(?:TABLE|DATABASE|INDEX|VIEW)\b|(?:drop|alter)\s+(?:table|database|index|view)\b)/;
// These tags bind values as parameters instead of inserting them into the text
const PARAMETERIZED_TAG = /(?:\$queryRaw|\$executeRaw|\bsql)(?:<[^`]{0,100}>)?$/;
const FORMAT_CALL = /\b(?:s?printf|String\.format|fmt\.Sprintf)\s*\(\s*$/i;
/** Values that cannot carry SQL: numbers, constants, lists of placeholders, escaped text and table prefixes of WordPress */
const HARMLESS =
  /^[\s({$]*(?:(?:parseInt|parseFloat|Number|int|float|intval|floatval|Integer\.parseInt)\s*\(|\(int\)|\d|[A-Z][A-Z\d]*(?:_[A-Z\d]+)*\s*(?:[^\w\s.([]|$)|\w*[pP]laceholders?\b|[\w$>.:-]{0,60}(?:[eE]scape|protect|[qQ]uote)\w{0,40}\(|(?:this->)?wpdb->)|["'](?:\?|%s)/;
const BEFORE_NAME = /\b(?:FROM|JOIN|INTO|UPDATE|TABLE|DATABASE|INDEX|VIEW)\s+(?:IF\s+EXISTS\s+)?["'`[]?$/i;

const MAX_LENGTH = 5000;
const MAX_LOOK_BACK = 500;

/** Variables written inside a string. Those in JavaScript templates already count as code. */
function embeddedVariable(content: string, quote: number, path: string): RegExp | null {
  const before = content.slice(Math.max(0, quote - 3), quote);
  if (/\.py$/i.test(path)) return /(?:^|[^a-z])(?:f|rf|fr)$/i.test(before) ? /\{(?=[^{}\s])/y : null;
  if (/\.cs$/i.test(path)) return /\$@?$|@\$$/.test(before) ? /\{(?=[^{}\s])/y : null;
  if (content[quote] !== '"') return null;
  if (/\.php$/i.test(path)) return /\{?\$(?=[a-zA-Z_{])/y;
  if (/\.rb$/i.test(path)) return /#\{/y;
  return null;
}

/** Finds SQL that is put together from variables, also when it is spread over several lines */
export function findSqlFromVariables(content: string, lines: string[], path: string, getSource: () => SourceText): Map<number, SqlFinding> {
  const findings = new Map<number, SqlFinding>();
  let checkedUntil = 0;

  for (let i = 0; i < lines.length; i++) {
    for (const match of lines[i].matchAll(KEYWORD)) {
      const source = getSource();
      const offset = source.offsetOf(i, match.index);
      if (offset < checkedUntil || source.isComment(i, match.index)) continue;
      const result = readQuery(content, offset, checkedUntil, path, source);
      checkedUntil = result.end;
      if (result.severity) findings.set(i, { startLine: i, endLine: source.lineAt(result.lastVariable), severity: result.severity });
    }
  }
  return findings;
}

interface Query {
  end: number;
  lastVariable: number;
  severity?: Severity;
}

function readQuery(content: string, offset: number, from: number, path: string, source: SourceText): Query {
  const isPhp = /\.php$/i.test(path);
  const isPython = /\.py$/i.test(path);
  const usesPercent = isPython || /\.rb$/i.test(path);

  if (source.kindAt(offset) !== 'text') return { end: offset + 1, lastVariable: offset };

  let quote = offset - 1;
  while (quote > from && offset - quote < MAX_LOOK_BACK && source.kindAt(quote) === 'text') quote--;
  const beforeQuote = content.slice(Math.max(0, quote - 120), quote);
  const isParameterized = content[quote] === '`' && PARAMETERIZED_TAG.test(beforeQuote);
  // In lower case these are also ordinary words, so they have to come first
  const isSentence = /[a-z]/.test(content[offset]) && /[^\s"'(]/.test(content.slice(quote + 1, offset));
  let embedded = embeddedVariable(content, quote, path);

  let sql = '';
  let lastVariable = offset;
  let hasValue = false;
  let hasName = false;
  const addVariable = (position: number, expression: string) => {
    if (HARMLESS.test(expression)) return;
    lastVariable = position;
    if (BEFORE_NAME.test(sql.slice(-40))) hasName = true;
    else hasValue = true;
  };

  let depth = 0;
  let afterOperator = false;
  let isInExpression = false;
  let wasText = true;
  let i = offset;
  const limit = Math.min(content.length, offset + MAX_LENGTH);

  while (i < limit) {
    const char = content[i];
    const kind = source.kindAt(i);

    if (kind === 'comment') {
      i++;
      continue;
    }
    if (kind === 'text') {
      if (depth === 0) {
        if (embedded) {
          embedded.lastIndex = i;
          const found = char === '{' && content[i + 1] === '{' ? null : embedded.exec(content);
          if (found) {
            const start = i + found[0].length;
            addVariable(i, content.slice(start, start + 60).split('}')[0]);
          } else if (char === '{' && content[i + 1] === '{') i++;
        }
        sql += char;
        afterOperator = false;
        isInExpression = false;
      }
      wasText = true;
      i++;
      continue;
    }

    const followsText = wasText;
    wasText = false;
    if (depth > 0) {
      if ('([{'.includes(char)) depth++;
      else if (')]}'.includes(char)) depth--;
      i++;
      // The rest of a template goes on after its variable
      if (depth === 0 && char === '}') wasText = true;
      continue;
    }

    if (char === '$' && content[i + 1] === '{' && (followsText || content[i - 1] === '`')) {
      addVariable(i, content.slice(i + 2, i + 62).split('}')[0]);
      depth = 1;
      i += 2;
    } else if (char === '"' || char === "'" || char === '`') {
      if (!followsText) embedded = embeddedVariable(content, i, path);
      // An empty string has no text in between
      if (!followsText && content[i + 1] === char) i++;
      afterOperator = false;
      isInExpression = false;
      i++;
    } else if (/\s/.test(char) || char === '\\') {
      if (char === '\n') isInExpression = false;
      i++;
    } else if (char === '+' || (isPhp && char === '.')) {
      afterOperator = true;
      isInExpression = false;
      i++;
    } else if (char === '%' && usesPercent && !afterOperator) {
      addVariable(i, content.slice(i + 1, i + 61));
      i++;
      break;
    } else if (char === ')' || char === '.') {
      const call = /^\)?\s*(?:%\s*(?=[\w({])|\.format\s*\()/.exec(content.slice(i, i + 60));
      if (call && (usesPercent || call[0].includes('format'))) addVariable(i, content.slice(i + call[0].length, i + call[0].length + 60));
      if (char === ')' || !isInExpression) break;
      i++;
    } else if (/^[frbu$@]{1,2}["']/i.test(content.slice(i, i + 3)) && !/[\w$]/.test(content[i - 1])) {
      i++; // the letters before a string, as in f"..."
    } else if (afterOperator || isInExpression) {
      if (afterOperator) addVariable(i, content.slice(i, i + 60).split(/[+;\n]/)[0]);
      afterOperator = false;
      isInExpression = true;
      if ('([{'.includes(char)) depth++;
      else if (',;'.includes(char)) break;
      i++;
    } else break;
  }

  if (FORMAT_CALL.test(beforeQuote) && /%[-+\d.$]*[sv]/i.test(sql)) hasValue = true;

  const isSql = !isParameterized && !isSentence && STATEMENT.test(sql);
  // The name of a table cannot be a parameter, and rarely comes from a user
  const severity = !isSql ? undefined : hasValue ? 'CRITICAL' : hasName ? 'HIGH' : undefined;
  return { end: Math.max(i, offset + 1), lastVariable, severity };
}
