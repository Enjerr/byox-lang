export type ByoxTokenKind =
  | 'number'
  | 'string'
  | 'ident'
  | 'keyword'
  | 'op'
  | 'punct'
  | 'comment'
  | 'eof';

export interface ByoxToken {
  kind: ByoxTokenKind;
  value: string;
  line: number;
  column: number;
}

const KEYWORDS = new Set(['let', 'fn', 'if', 'else', 'while', 'return', 'true', 'false']);

export function tokenizeByox(source: string, includeComments = false): ByoxToken[] {
  const tokens: ByoxToken[] = [];
  let i = 0;
  let line = 1;
  let col = 1;

  while (i < source.length) {
    const ch = source[i];
    const next = source[i + 1] ?? '';

    if (ch === ' ' || ch === '\t' || ch === '\r') {
      i += 1;
      col += 1;
      continue;
    }
    if (ch === '\n') {
      i += 1;
      line += 1;
      col = 1;
      continue;
    }

    if (ch === '/' && next === '/') {
      const startCol = col;
      let text = '';
      while (i < source.length && source[i] !== '\n') {
        text += source[i];
        i += 1;
        col += 1;
      }
      if (includeComments) {
        tokens.push({ kind: 'comment', value: text, line, column: startCol });
      }
      continue;
    }

    if (ch === '/' && next === '*') {
      const startLine = line;
      const startCol = col;
      let text = '/*';
      i += 2;
      col += 2;
      while (i < source.length && !(source[i] === '*' && source[i + 1] === '/')) {
        text += source[i];
        if (source[i] === '\n') {
          line += 1;
          col = 1;
        } else {
          col += 1;
        }
        i += 1;
      }
      if (i < source.length) {
        text += '*/';
        i += 2;
        col += 2;
      }
      if (includeComments) {
        tokens.push({ kind: 'comment', value: text, line: startLine, column: startCol });
      }
      continue;
    }

    if (ch === '"' || ch === "'") {
      const quote = ch;
      const startCol = col;
      i += 1;
      col += 1;
      let val = '';
      while (i < source.length && source[i] !== quote) {
        if (source[i] === '\\' && i + 1 < source.length) {
          val += source[i + 1];
          i += 2;
          col += 2;
        } else {
          val += source[i];
          i += 1;
          col += 1;
        }
      }
      if (i >= source.length) {
        throw new Error(`Unterminated string at line ${line}`);
      }
      i += 1;
      col += 1;
      tokens.push({ kind: 'string', value: val, line, column: startCol });
      continue;
    }

    const two = source.slice(i, i + 2);
    if (two === '==' || two === '!=' || two === '<=' || two === '>=' || two === '&&' || two === '||') {
      tokens.push({ kind: 'op', value: two, line, column: col });
      i += 2;
      col += 2;
      continue;
    }

    if ('+-*/%<>=!'.includes(ch)) {
      tokens.push({ kind: 'op', value: ch, line, column: col });
      i += 1;
      col += 1;
      continue;
    }

    if ('(){}[],;'.includes(ch)) {
      tokens.push({ kind: 'punct', value: ch, line, column: col });
      i += 1;
      col += 1;
      continue;
    }

    if (/[0-9]/.test(ch)) {
      const startCol = col;
      let num = ch;
      i += 1;
      col += 1;
      while (i < source.length && /[0-9.]/.test(source[i])) {
        num += source[i];
        i += 1;
        col += 1;
      }
      tokens.push({ kind: 'number', value: num, line, column: startCol });
      continue;
    }

    if (/[A-Za-z_]/.test(ch)) {
      const startCol = col;
      let word = ch;
      i += 1;
      col += 1;
      while (i < source.length && /[A-Za-z0-9_]/.test(source[i])) {
        word += source[i];
        i += 1;
        col += 1;
      }
      tokens.push({
        kind: KEYWORDS.has(word) ? 'keyword' : 'ident',
        value: word,
        line,
        column: startCol
      });
      continue;
    }

    throw new Error(`Unexpected character "${ch}" at ${line}:${col}`);
  }

  tokens.push({ kind: 'eof', value: '', line, column: col });
  return tokens;
}
