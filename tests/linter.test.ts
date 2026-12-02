import assert from 'node:assert/strict';
import test from 'node:test';
import { lintByoxSource } from '../src/core/linter.ts';

test('AST guardrail linter catches comments, unused variables, deep nesting, and eval calls', () => {
  const clean = lintByoxSource(`
    let double = fn(x) { return x * 2; };
    double(21);
  `);
  assert.equal(clean.passed, true);

  const commentLine = ['/', '/ banned comment'].join('');
  const evalCall = ['ev', 'al("1+1")'].join('');
  const dirty = lintByoxSource(`
    ${commentLine}
    let unused = 42;
    let x = 1;
    if (x == 1) {
      if (x == 1) {
        if (x == 1) {
          if (x == 1) {
            ${evalCall};
          }
        }
      }
    }
  `, 3);

  assert.equal(dirty.passed, false);
  const rules = new Set(dirty.diagnostics.map((d) => d.rule));
  assert.ok(rules.has('no-comments'));
  assert.ok(rules.has('no-unused-vars'));
  assert.ok(rules.has('max-nesting-depth'));
  assert.ok(rules.has('no-eval-call'));
});
