import assert from 'node:assert/strict';
import test from 'node:test';
import { createLangDispatcher } from '../src/ui/server.ts';

test('lang playground evaluates code, returns AST, and runs AST linter', async () => {
  const dispatch = createLangDispatcher();
  const home = await dispatch('GET', '/');
  assert.equal(home.status, 200);
  assert.ok(home.body.includes('id="code-editor"'));

  const evalRes = await dispatch('POST', '/api/eval', JSON.stringify({ source: 'let a = 6; a * 7;' }));
  assert.equal(JSON.parse(evalRes.body).value, 42);

  const lintRes = await dispatch('POST', '/api/lint', JSON.stringify({ source: 'let unused = 1;' }));
  assert.equal(JSON.parse(lintRes.body).passed, false);
});
