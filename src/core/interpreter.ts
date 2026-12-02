import { parseByox, type ExprNode, type StmtNode } from './parser.ts';

export type ByoxValue =
  | number
  | string
  | boolean
  | null
  | ByoxValue[]
  | { kind: 'closure'; params: string[]; body: StmtNode[]; env: EnvFrame }
  | { kind: 'builtin'; fn: (args: ByoxValue[]) => ByoxValue };

class EnvFrame {
  private readonly vars = new Map<string, ByoxValue>();
  private readonly parent: EnvFrame | null;

  constructor(parent: EnvFrame | null = null) {
    this.parent = parent;
  }

  define(name: string, val: ByoxValue): void {
    this.vars.set(name, val);
  }

  get(name: string): ByoxValue {
    if (this.vars.has(name)) {
      return this.vars.get(name) ?? null;
    }
    if (this.parent) {
      return this.parent.get(name);
    }
    throw new Error(`Undefined variable: ${name}`);
  }

  assign(name: string, val: ByoxValue): void {
    if (this.vars.has(name)) {
      this.vars.set(name, val);
      return;
    }
    if (this.parent) {
      this.parent.assign(name, val);
      return;
    }
    throw new Error(`Cannot assign undefined variable: ${name}`);
  }
}

interface ReturnSignal {
  isReturn: true;
  value: ByoxValue;
}

function createGlobalEnv(): EnvFrame {
  const env = new EnvFrame(null);
  env.define('len', {
    kind: 'builtin',
    fn: (args) => {
      const target = args[0];
      if (Array.isArray(target) || typeof target === 'string') {
        return target.length;
      }
      return 0;
    }
  });
  env.define('push', {
    kind: 'builtin',
    fn: (args) => {
      const arr = args[0];
      if (!Array.isArray(arr)) {
        throw new Error('push() requires an array first argument.');
      }
      return [...arr, args[1] ?? null];
    }
  });
  env.define('str', {
    kind: 'builtin',
    fn: (args) => String(args[0] ?? '')
  });
  return env;
}

function isTruthy(val: ByoxValue): boolean {
  return Boolean(val);
}

function evalExpr(node: ExprNode, env: EnvFrame): ByoxValue {
  if (node.kind === 'number' || node.kind === 'string' || node.kind === 'boolean') {
    return node.value;
  }
  if (node.kind === 'ident') {
    return env.get(node.name);
  }
  if (node.kind === 'array') {
    return node.elements.map((e) => evalExpr(e, env));
  }
  if (node.kind === 'index') {
    const arr = evalExpr(node.target, env);
    const idx = Number(evalExpr(node.index, env));
    if (!Array.isArray(arr)) {
      throw new Error('Indexing requires an array.');
    }
    return arr[idx] ?? null;
  }
  if (node.kind === 'unary') {
    const right = evalExpr(node.right, env);
    return node.op === '!' ? !isTruthy(right) : -Number(right);
  }
  if (node.kind === 'binary') {
    if (node.op === '&&') {
      return isTruthy(evalExpr(node.left, env)) && isTruthy(evalExpr(node.right, env));
    }
    if (node.op === '||') {
      return isTruthy(evalExpr(node.left, env)) || isTruthy(evalExpr(node.right, env));
    }
    const left = evalExpr(node.left, env);
    const right = evalExpr(node.right, env);
    if (node.op === '+') {
      if (typeof left === 'string' || typeof right === 'string') {
        return String(left) + String(right);
      }
      return Number(left) + Number(right);
    }
    if (node.op === '-') { return Number(left) - Number(right); }
    if (node.op === '*') { return Number(left) * Number(right); }
    if (node.op === '/') { return Number(left) / Number(right); }
    if (node.op === '%') { return Number(left) % Number(right); }
    if (node.op === '==') { return left === right; }
    if (node.op === '!=') { return left !== right; }
    if (node.op === '<') { return Number(left) < Number(right); }
    if (node.op === '<=') { return Number(left) <= Number(right); }
    if (node.op === '>') { return Number(left) > Number(right); }
    return Number(left) >= Number(right);
  }
  if (node.kind === 'fn') {
    return { kind: 'closure', params: node.params, body: node.body, env };
  }

  const callee = evalExpr(node.callee, env);
  const args = node.args.map((a) => evalExpr(a, env));
  if (typeof callee === 'object' && callee !== null && !Array.isArray(callee)) {
    if (callee.kind === 'builtin') {
      return callee.fn(args);
    }
    if (callee.kind === 'closure') {
      const callEnv = new EnvFrame(callee.env);
      for (let i = 0; i < callee.params.length; i += 1) {
        callEnv.define(callee.params[i], args[i] ?? null);
      }
      const res = evalBlock(callee.body, callEnv);
      return res.returned ? res.value : res.value;
    }
  }
  throw new Error(`Target at line ${node.line} is not callable.`);
}

function evalBlock(stmts: StmtNode[], env: EnvFrame): { returned: boolean; value: ByoxValue } {
  let last: ByoxValue = null;
  for (const stmt of stmts) {
    if (stmt.kind === 'let') {
      last = evalExpr(stmt.value, env);
      env.define(stmt.name, last);
    } else if (stmt.kind === 'assign') {
      last = evalExpr(stmt.value, env);
      env.assign(stmt.name, last);
    } else if (stmt.kind === 'return') {
      const ret: ReturnSignal = {
        isReturn: true,
        value: stmt.value ? evalExpr(stmt.value, env) : null
      };
      return { returned: true, value: ret.value };
    } else if (stmt.kind === 'if') {
      const cond = evalExpr(stmt.condition, env);
      const branch = isTruthy(cond) ? stmt.thenBranch : stmt.elseBranch;
      const res = evalBlock(branch, new EnvFrame(env));
      if (res.returned) {
        return res;
      }
      last = res.value;
    } else if (stmt.kind === 'while') {
      let guard = 0;
      while (isTruthy(evalExpr(stmt.condition, env))) {
        guard += 1;
        if (guard > 10000) {
          throw new Error('Loop iteration guard exceeded.');
        }
        const res = evalBlock(stmt.body, new EnvFrame(env));
        if (res.returned) {
          return res;
        }
        last = res.value;
      }
    } else {
      last = evalExpr(stmt.expr, env);
    }
  }
  return { returned: false, value: last };
}

export function evaluateByox(source: string): ByoxValue {
  const ast = parseByox(source);
  return evalBlock(ast.statements, createGlobalEnv()).value;
}
