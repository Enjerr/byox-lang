import { tokenizeByox, type ByoxToken } from './lexer.ts';

export type ExprNode =
  | { kind: 'number'; value: number; line: number }
  | { kind: 'string'; value: string; line: number }
  | { kind: 'boolean'; value: boolean; line: number }
  | { kind: 'ident'; name: string; line: number }
  | { kind: 'array'; elements: ExprNode[]; line: number }
  | { kind: 'index'; target: ExprNode; index: ExprNode; line: number }
  | { kind: 'unary'; op: string; right: ExprNode; line: number }
  | { kind: 'binary'; op: string; left: ExprNode; right: ExprNode; line: number }
  | { kind: 'call'; callee: ExprNode; args: ExprNode[]; line: number }
  | { kind: 'fn'; params: string[]; body: StmtNode[]; line: number };

export type StmtNode =
  | { kind: 'let'; name: string; value: ExprNode; line: number }
  | { kind: 'assign'; name: string; value: ExprNode; line: number }
  | { kind: 'return'; value: ExprNode | null; line: number }
  | { kind: 'if'; condition: ExprNode; thenBranch: StmtNode[]; elseBranch: StmtNode[]; line: number }
  | { kind: 'while'; condition: ExprNode; body: StmtNode[]; line: number }
  | { kind: 'expr'; expr: ExprNode; line: number };

export interface ProgramAst {
  statements: StmtNode[];
}

const PRECEDENCE: Record<string, number> = {
  '||': 1,
  '&&': 2,
  '==': 3,
  '!=': 3,
  '<': 4,
  '<=': 4,
  '>': 4,
  '>=': 4,
  '+': 5,
  '-': 5,
  '*': 6,
  '/': 6,
  '%': 6
};

class ParserCursor {
  private readonly tokens: ByoxToken[];
  private pos = 0;

  constructor(tokens: ByoxToken[]) {
    this.tokens = tokens;
  }

  peek(offset = 0): ByoxToken {
    return this.tokens[Math.min(this.pos + offset, this.tokens.length - 1)];
  }

  advance(): ByoxToken {
    const tok = this.peek();
    if (this.pos < this.tokens.length - 1) {
      this.pos += 1;
    }
    return tok;
  }

  expect(kind: ByoxToken['kind'], value?: string): ByoxToken {
    const tok = this.peek();
    if (tok.kind !== kind || (value !== undefined && tok.value !== value)) {
      throw new Error(`Expected ${value ?? kind}, got "${tok.value}" at line ${tok.line}`);
    }
    return this.advance();
  }

  match(kind: ByoxToken['kind'], value: string): boolean {
    const tok = this.peek();
    if (tok.kind === kind && tok.value === value) {
      this.advance();
      return true;
    }
    return false;
  }

  parseProgram(): ProgramAst {
    const statements: StmtNode[] = [];
    while (this.peek().kind !== 'eof') {
      statements.push(this.parseStatement());
    }
    return { statements };
  }

  private parseBlock(): StmtNode[] {
    this.expect('punct', '{');
    const stmts: StmtNode[] = [];
    while (this.peek().kind !== 'eof' && !(this.peek().kind === 'punct' && this.peek().value === '}')) {
      stmts.push(this.parseStatement());
    }
    this.expect('punct', '}');
    return stmts;
  }

  private parseStatement(): StmtNode {
    const tok = this.peek();
    if (tok.kind === 'keyword' && tok.value === 'let') {
      this.advance();
      const ident = this.expect('ident');
      this.expect('op', '=');
      const value = this.parseExpression(0);
      this.match('punct', ';');
      return { kind: 'let', name: ident.value, value, line: tok.line };
    }
    if (tok.kind === 'keyword' && tok.value === 'return') {
      this.advance();
      if (this.match('punct', ';')) {
        return { kind: 'return', value: null, line: tok.line };
      }
      const value = this.parseExpression(0);
      this.match('punct', ';');
      return { kind: 'return', value, line: tok.line };
    }
    if (tok.kind === 'keyword' && tok.value === 'if') {
      this.advance();
      this.expect('punct', '(');
      const condition = this.parseExpression(0);
      this.expect('punct', ')');
      const thenBranch = this.parseBlock();
      const elseBranch = this.match('keyword', 'else') ? this.parseBlock() : [];
      return { kind: 'if', condition, thenBranch, elseBranch, line: tok.line };
    }
    if (tok.kind === 'keyword' && tok.value === 'while') {
      this.advance();
      this.expect('punct', '(');
      const condition = this.parseExpression(0);
      this.expect('punct', ')');
      const body = this.parseBlock();
      return { kind: 'while', condition, body, line: tok.line };
    }
    if (tok.kind === 'ident' && this.peek(1).kind === 'op' && this.peek(1).value === '=') {
      this.advance();
      this.advance();
      const value = this.parseExpression(0);
      this.match('punct', ';');
      return { kind: 'assign', name: tok.value, value, line: tok.line };
    }
    const expr = this.parseExpression(0);
    this.match('punct', ';');
    return { kind: 'expr', expr, line: tok.line };
  }

  private parseExpression(minPrec: number): ExprNode {
    let left = this.parsePrefix();
    while (true) {
      const tok = this.peek();
      if (tok.kind === 'punct' && tok.value === '(') {
        this.advance();
        const args: ExprNode[] = [];
        while (!(this.peek().kind === 'punct' && this.peek().value === ')')) {
          args.push(this.parseExpression(0));
          if (!this.match('punct', ',')) {
            break;
          }
        }
        this.expect('punct', ')');
        left = { kind: 'call', callee: left, args, line: tok.line };
        continue;
      }
      if (tok.kind === 'punct' && tok.value === '[') {
        this.advance();
        const index = this.parseExpression(0);
        this.expect('punct', ']');
        left = { kind: 'index', target: left, index, line: tok.line };
        continue;
      }
      if (tok.kind === 'op' && (PRECEDENCE[tok.value] ?? 0) > minPrec) {
        const prec = PRECEDENCE[tok.value];
        this.advance();
        const right = this.parseExpression(prec);
        left = { kind: 'binary', op: tok.value, left, right, line: tok.line };
        continue;
      }
      break;
    }
    return left;
  }

  private parsePrefix(): ExprNode {
    const tok = this.advance();
    if (tok.kind === 'number') {
      return { kind: 'number', value: Number(tok.value), line: tok.line };
    }
    if (tok.kind === 'string') {
      return { kind: 'string', value: tok.value, line: tok.line };
    }
    if (tok.kind === 'keyword' && (tok.value === 'true' || tok.value === 'false')) {
      return { kind: 'boolean', value: tok.value === 'true', line: tok.line };
    }
    if (tok.kind === 'ident') {
      return { kind: 'ident', name: tok.value, line: tok.line };
    }
    if (tok.kind === 'op' && (tok.value === '-' || tok.value === '!')) {
      return { kind: 'unary', op: tok.value, right: this.parseExpression(7), line: tok.line };
    }
    if (tok.kind === 'punct' && tok.value === '(') {
      const inner = this.parseExpression(0);
      this.expect('punct', ')');
      return inner;
    }
    if (tok.kind === 'punct' && tok.value === '[') {
      const elements: ExprNode[] = [];
      while (!(this.peek().kind === 'punct' && this.peek().value === ']')) {
        elements.push(this.parseExpression(0));
        if (!this.match('punct', ',')) {
          break;
        }
      }
      this.expect('punct', ']');
      return { kind: 'array', elements, line: tok.line };
    }
    if (tok.kind === 'keyword' && tok.value === 'fn') {
      this.expect('punct', '(');
      const params: string[] = [];
      while (!(this.peek().kind === 'punct' && this.peek().value === ')')) {
        params.push(this.expect('ident').value);
        if (!this.match('punct', ',')) {
          break;
        }
      }
      this.expect('punct', ')');
      const body = this.parseBlock();
      return { kind: 'fn', params, body, line: tok.line };
    }
    throw new Error(`Unexpected token "${tok.value}" at line ${tok.line}`);
  }
}

export function parseByox(source: string): ProgramAst {
  const tokens = tokenizeByox(source, false);
  return new ParserCursor(tokens).parseProgram();
}
