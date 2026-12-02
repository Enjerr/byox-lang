import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateByox } from '../src/core/interpreter.ts';

test('byox-lang evaluates closures, recursion, and arrays cleanly', () => {
  const fib = evaluateByox(`
    let fib = fn(n) {
      if (n < 2) { return n; }
      return fib(n - 1) + fib(n - 2);
    };
    fib(7);
  `);
  assert.equal(fib, 13);

  const closure = evaluateByox(`
    let makeAdder = fn(base) {
      return fn(x) { return base + x; };
    };
    let addTen = makeAdder(10);
    let items = push([1, 2], addTen(5));
    len(items) + items[2];
  `);
  assert.equal(closure, 18);
});
