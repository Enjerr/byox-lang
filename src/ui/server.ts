import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { evaluateByox } from '../core/interpreter.ts';
import { lintByoxSource } from '../core/linter.ts';
import { parseByox } from '../core/parser.ts';

export interface LangHttpResponse {
  status: number;
  contentType: string;
  body: string;
}

export function createLangDispatcher(): (method: string, rawUrl: string, bodyText?: string) => Promise<LangHttpResponse> {
  return async (method: string, rawUrl: string, bodyText = ''): Promise<LangHttpResponse> => {
    const url = rawUrl.split('?')[0];
    if (method === 'GET' && url === '/') {
      const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>BYOX Lang Playground</title></head><body><h1>BYOX Language & AST Linter</h1><textarea id="code-editor">let fib = fn(n) { if (n < 2) { return n; } return fib(n - 1) + fib(n - 2); }; fib(6);</textarea><button id="eval-btn" type="button">Evaluate</button><pre id="lint-output"></pre></body></html>`;
      return { status: 200, contentType: 'text/html; charset=utf-8', body: html };
    }
    const payload = bodyText ? (JSON.parse(bodyText) as { source?: string }) : {};
    const source = payload.source ?? '';
    if (method === 'POST' && url === '/api/eval') {
      return { status: 200, contentType: 'application/json; charset=utf-8', body: JSON.stringify({ value: evaluateByox(source) }) };
    }
    if (method === 'POST' && url === '/api/ast') {
      return { status: 200, contentType: 'application/json; charset=utf-8', body: JSON.stringify(parseByox(source)) };
    }
    if (method === 'POST' && url === '/api/lint') {
      return { status: 200, contentType: 'application/json; charset=utf-8', body: JSON.stringify(lintByoxSource(source)) };
    }
    return { status: 404, contentType: 'application/json; charset=utf-8', body: JSON.stringify({ error: 'Not Found' }) };
  };
}

export function createLangServer(): Server {
  const dispatch = createLangDispatcher();
  return createServer((req: IncomingMessage, res: ServerResponse) => {
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => chunks.push(c));
    req.on('end', () => {
      void dispatch(req.method ?? 'GET', req.url ?? '/', Buffer.concat(chunks).toString('utf8')).then((result) => {
        res.writeHead(result.status, { 'content-type': result.contentType });
        res.end(result.body);
      });
    });
  });
}
