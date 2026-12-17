/**
 * Tiny, safe expression language (no eval). Powers the function grapher, curve-matching
 * exercises and the *verified* numeric answers inside lesson files.
 */
import * as M from './vmath';

type Env = Record<string, number>;
export type Fn = (env: Env) => number;

const FUNCS: Record<string, [number, (...a: number[]) => number]> = {
  sin: [1, Math.sin],
  cos: [1, Math.cos],
  tan: [1, Math.tan],
  asin: [1, Math.asin],
  acos: [1, Math.acos],
  atan: [1, Math.atan],
  atan2: [2, Math.atan2],
  sqrt: [1, Math.sqrt],
  abs: [1, Math.abs],
  exp: [1, Math.exp],
  log: [1, Math.log],
  ln: [1, Math.log],
  log2: [1, Math.log2],
  log10: [1, Math.log10],
  floor: [1, Math.floor],
  ceil: [1, Math.ceil],
  round: [1, Math.round],
  sign: [1, Math.sign],
  frac: [1, M.frac],
  saturate: [1, M.saturate],
  min: [2, Math.min],
  max: [2, Math.max],
  pow: [2, Math.pow],
  mod: [2, (a, b) => a - b * Math.floor(a / b)],
  step: [2, (e, x) => (x >= e ? 1 : 0)],
  lerp: [3, M.lerp],
  clamp: [3, M.clamp],
  smoothstep: [3, M.smoothstep],
  smootherstep: [3, M.smootherstep],
  noise: [1, (x) => M.gnoise(x, 0.5, 7)],
  degrees: [1, (x) => x / M.DEG],
  radians: [1, (x) => x * M.DEG],
  length: [2, Math.hypot],
};
const CONSTS: Env = { pi: Math.PI, tau: Math.PI * 2, e: Math.E };
export const FUNCTION_NAMES = Object.keys(FUNCS);

export function compile(src: string, vars: string[] = ['x', 't']): Fn {
  const toks = src.match(/\d*\.?\d+(?:e[-+]?\d+)?|[a-zA-Z_]\w*|[-+*/^%(),]|\S/g) ?? [];
  let i = 0;
  const peek = () => toks[i];
  const fail = (m: string): never => {
    throw new Error(m);
  };
  const eat = (t: string) =>
    peek() === t ? void i++ : fail(`Expected "${t}" but found "${peek() ?? 'end of expression'}"`);

  const sum = (): Fn => {
    let l = product();
    while (peek() === '+' || peek() === '-') {
      const op = toks[i++],
        a = l,
        b = product();
      l = op === '+' ? (e) => a(e) + b(e) : (e) => a(e) - b(e);
    }
    return l;
  };
  const product = (): Fn => {
    let l = unary();
    while (peek() === '*' || peek() === '/' || peek() === '%') {
      const op = toks[i++],
        a = l,
        b = unary();
      l = op === '*' ? (e) => a(e) * b(e) : op === '/' ? (e) => a(e) / b(e) : (e) => a(e) % b(e);
    }
    return l;
  };
  const unary = (): Fn => {
    if (peek() === '-') {
      i++;
      const a = unary();
      return (e) => -a(e);
    }
    if (peek() === '+') {
      i++;
      return unary();
    }
    return power();
  };
  const power = (): Fn => {
    const a = atom();
    if (peek() === '^') {
      i++;
      const b = unary();
      return (e) => Math.pow(a(e), b(e));
    }
    return a;
  };
  const atom = (): Fn => {
    const t = toks[i++];
    if (t === undefined) return fail('The expression is incomplete');
    if (/^[\d.]/.test(t)) {
      const n = Number(t);
      return Number.isNaN(n) ? fail(`"${t}" is not a number`) : () => n;
    }
    if (t === '(') {
      const a = sum();
      eat(')');
      return a;
    }
    if (/^[a-zA-Z_]/.test(t)) {
      if (peek() === '(') {
        const f = FUNCS[t] ?? fail(`Unknown function "${t}"`);
        i++;
        const args: Fn[] = [];
        if (peek() !== ')') {
          args.push(sum());
          while (peek() === ',') {
            i++;
            args.push(sum());
          }
        }
        eat(')');
        if (args.length !== f[0]) fail(`${t}() takes ${f[0]} argument${f[0] > 1 ? 's' : ''}, got ${args.length}`);
        return (e) => f[1](...args.map((a) => a(e)));
      }
      if (vars.includes(t)) return (e) => e[t];
      if (t in CONSTS) return () => CONSTS[t];
      return fail(t in FUNCS ? `${t} needs parentheses, for example ${t}(x)` : `Unknown name "${t}"`);
    }
    return fail(`Unexpected "${t}"`);
  };
  const f = sum();
  if (i < toks.length) fail(`Unexpected "${toks[i]}"`);
  return f;
}
export const evaluate = (src: string) => compile(src, [])({});
