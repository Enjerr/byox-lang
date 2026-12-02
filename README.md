# `byox-lang` — Build Your Own Programming Language & AST Linter

Lenguaje de programación propio con lexer, parser Pratt, evaluador con closures, recursión y arrays, y linter estático sobre AST (`no-comments`, `no-unused-vars`, `max-nesting-depth`, `no-eval-call`) que demuestra cómo las herramientas `build-your-own-x` implementan Guardrails reales.

```bash
node --test tests/*.test.ts
node scripts/run-guardrails.ts
```
