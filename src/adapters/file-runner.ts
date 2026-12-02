import { readFileSync } from 'node:fs';
import { evaluateByox, type ByoxValue } from '../core/interpreter.ts';
import { lintByoxSource, type LintReport } from '../core/linter.ts';
import { parseByox, type ProgramAst } from '../core/parser.ts';

export function runByoxFile(path: string): ByoxValue {
  const source = readFileSync(path, 'utf8');
  return evaluateByox(source);
}

export function parseByoxFile(path: string): ProgramAst {
  const source = readFileSync(path, 'utf8');
  return parseByox(source);
}

export function lintByoxFile(path: string): LintReport {
  const source = readFileSync(path, 'utf8');
  return lintByoxSource(source);
}
