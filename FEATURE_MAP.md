# Feature Map — `byox-lang`

## Architecture
- `src/core/lexer.ts` — Tokenizes numbers, strings, booleans, operators, keywords (`let`, `fn`, `if`, `else`, `while`, `return`) and optional comment tokens.
- `src/core/parser.ts` — Pratt expression parser + statement parser producing typed AST nodes.
- `src/core/interpreter.ts` — Lexical environments, closures, recursion, arrays, `len`/`push`/`str`.
- `src/core/linter.ts` — Static AST + token rule engine (`no-comments`, `no-unused-vars`, `max-nesting-depth`, `no-eval-call`).
- `src/adapters/file-runner.ts` — Reads `.byox` files and formats human/JSON diagnostics.
- `src/ui/server.ts` — Web Playground (`GET /`, `POST /api/eval`, `POST /api/ast`, `POST /api/lint`).
- `src/cli/index.ts` — Subcommands `run`, `ast`, `lint`.

## Verification
`node scripts/run-guardrails.ts && node --test tests/*.test.ts`
