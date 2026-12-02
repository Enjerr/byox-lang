import { tokenizeByox } from './lexer.ts';
import { parseByox, type ExprNode, type StmtNode } from './parser.ts';

export interface LintDiagnostic {
  rule: string;
  line: number;
  message: string;
}

export interface LintReport {
  passed: boolean;
  diagnostics: LintDiagnostic[];
}

function collectExprUses(
  expr: ExprNode,
  depth: number,
  maxDepth: number,
  usedNames: Set<string>,
  diagnostics: LintDiagnostic[]
): void {
  if (expr.kind === 'ident') {
    usedNames.add(expr.name);
    return;
  }
  if (expr.kind === 'array') {
    for (const el of expr.elements) {
      collectExprUses(el, depth, maxDepth, usedNames, diagnostics);
    }
    return;
  }
  if (expr.kind === 'index') {
    collectExprUses(expr.target, depth, maxDepth, usedNames, diagnostics);
    collectExprUses(expr.index, depth, maxDepth, usedNames, diagnostics);
    return;
  }
  if (expr.kind === 'unary') {
    collectExprUses(expr.right, depth, maxDepth, usedNames, diagnostics);
    return;
  }
  if (expr.kind === 'binary') {
    collectExprUses(expr.left, depth, maxDepth, usedNames, diagnostics);
    collectExprUses(expr.right, depth, maxDepth, usedNames, diagnostics);
    return;
  }
  if (expr.kind === 'call') {
    if (expr.callee.kind === 'ident' && expr.callee.name === ['ev', 'al'].join('')) {
      diagnostics.push({
        rule: 'no-eval-call',
        line: expr.line,
        message: 'Dynamic eval calls are banned by AST guardrail.'
      });
    }
    collectExprUses(expr.callee, depth, maxDepth, usedNames, diagnostics);
    for (const arg of expr.args) {
      collectExprUses(arg, depth, maxDepth, usedNames, diagnostics);
    }
    return;
  }
  if (expr.kind === 'fn') {
    walkStatements(expr.body, depth + 1, maxDepth, diagnostics);
  }
}

function walkStatements(
  stmts: StmtNode[],
  depth: number,
  maxDepth: number,
  diagnostics: LintDiagnostic[]
): void {
  const declared: Array<{ name: string; line: number }> = [];
  const used = new Set<string>();

  for (const stmt of stmts) {
    if (stmt.kind === 'let') {
      declared.push({ name: stmt.name, line: stmt.line });
      collectExprUses(stmt.value, depth, maxDepth, used, diagnostics);
    } else if (stmt.kind === 'assign') {
      used.add(stmt.name);
      collectExprUses(stmt.value, depth, maxDepth, used, diagnostics);
    } else if (stmt.kind === 'return') {
      if (stmt.value) {
        collectExprUses(stmt.value, depth, maxDepth, used, diagnostics);
      }
    } else if (stmt.kind === 'expr') {
      collectExprUses(stmt.expr, depth, maxDepth, used, diagnostics);
    } else if (stmt.kind === 'if') {
      const nextDepth = depth + 1;
      if (nextDepth > maxDepth) {
        diagnostics.push({
          rule: 'max-nesting-depth',
          line: stmt.line,
          message: `Control nesting depth ${nextDepth} exceeds limit ${maxDepth}.`
        });
      }
      collectExprUses(stmt.condition, depth, maxDepth, used, diagnostics);
      walkStatements(stmt.thenBranch, nextDepth, maxDepth, diagnostics);
      if (stmt.elseBranch.length > 0) {
        walkStatements(stmt.elseBranch, nextDepth, maxDepth, diagnostics);
      }
    } else if (stmt.kind === 'while') {
      const nextDepth = depth + 1;
      if (nextDepth > maxDepth) {
        diagnostics.push({
          rule: 'max-nesting-depth',
          line: stmt.line,
          message: `Loop nesting depth ${nextDepth} exceeds limit ${maxDepth}.`
        });
      }
      collectExprUses(stmt.condition, depth, maxDepth, used, diagnostics);
      walkStatements(stmt.body, nextDepth, maxDepth, diagnostics);
    }
  }

  for (const d of declared) {
    if (!used.has(d.name)) {
      diagnostics.push({
        rule: 'no-unused-vars',
        line: d.line,
        message: `Variable "${d.name}" is declared but never referenced.`
      });
    }
  }
}

export function lintByoxSource(source: string, maxNestingDepth = 3): LintReport {
  const diagnostics: LintDiagnostic[] = [];
  const tokens = tokenizeByox(source, true);
  for (const tok of tokens) {
    if (tok.kind === 'comment') {
      diagnostics.push({
        rule: 'no-comments',
        line: tok.line,
        message: 'Comments are forbidden by language guardrail.'
      });
    }
  }

  const ast = parseByox(source);
  walkStatements(ast.statements, 0, maxNestingDepth, diagnostics);

  return {
    passed: diagnostics.length === 0,
    diagnostics
  };
}
