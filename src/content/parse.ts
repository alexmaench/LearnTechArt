/** Turns one lesson markdown file into typed data. The format is documented in README.md. Throws with file context on mistakes. */
import { evaluate, compile } from '../lib/expr';
import type { Choice, Exercise, Formula, Lesson, Quiz, Snippet } from './types';

const list = (s = '') =>
  s
    .split(';')
    .map((x) => x.trim())
    .filter(Boolean);
const nums = (s: string) =>
  s
    .trim()
    .split(/\s+/)
    .map((x) => evaluate(x));

function choices(body: string): Choice[] {
  return [...body.matchAll(/^- \[(x| )\] (.+?) :: (.+)$/gm)].map((m) => ({ ok: m[1] === 'x', text: m[2], why: m[3] }));
}
function snippet(body: string): Snippet {
  const m = body.match(/```(\w+)( run)?\n([\s\S]*?)```/);
  return {
    text: body.replace(/```[\s\S]*?```/, '').trim(),
    code: m?.[3].trimEnd() ?? '',
    lang: m?.[1] === 'csharp' ? 'csharp' : 'hlsl',
    run: !!m?.[2],
  };
}
/** Splits `key: value` lines (hint, answer, ...) away from the free-form prompt. */
function fields(body: string, keys: string[]) {
  const f: Record<string, string[]> = {},
    rest: string[] = [];
  let fence = false;
  for (const line of body.split('\n')) {
    if (line.startsWith('```')) fence = !fence;
    const m = !fence && line.match(/^(\w+): (.+)$/);
    if (m && keys.includes(m[1])) (f[m[1]] ??= []).push(m[2].trim());
    else if (!line.startsWith('- [')) rest.push(line);
  }
  return { f, rest: rest.join('\n').trim() };
}
function exercise(head: string, body: string, n: number): Exercise {
  const m = head.match(/^(\w+)(?: L([123]))? \| (.+)$/);
  if (!m) throw new Error(`Bad exercise heading "${head}"`);
  const { f, rest } = fields(body, [
    'hint',
    'because',
    'answer',
    'tol',
    'unit',
    'trap',
    'template',
    'blank',
    'f',
    'params',
    'target',
    'view',
    'draw',
    'start',
    'bug',
    'fix',
  ]);
  const base = {
    id: `e${n}`,
    title: m[3],
    level: (Number(m[2]) || n) as 1 | 2 | 3,
    prompt: rest,
    hints: f.hint ?? [],
    because: f.because?.[0] ?? '',
  };
  const need = (k: string) =>
    f[k]?.[0] ??
    (() => {
      throw new Error(`Exercise "${m[3]}" is missing ${k}:`);
    })();
  switch (m[1]) {
    case 'mcq':
      return { ...base, type: 'mcq', choices: choices(body) };
    case 'num':
      return {
        ...base,
        type: 'num',
        answer: evaluate(need('answer')),
        tol: Number(f.tol?.[0] ?? 0.011),
        unit: f.unit?.[0] ?? '',
        traps: (f.trap ?? []).map((t) => {
          const [v, why] = t.split(' :: ');
          return { value: evaluate(v), why };
        }),
      };
    case 'fill':
      return {
        ...base,
        type: 'fill',
        template: need('template'),
        blanks: (f.blank ?? []).map((b) => b.split(' | ').map((x) => x.trim())),
      };
    case 'pick': {
      const cs = choices(body).map((c) => {
        const [fn, ...d] = c.text.split(' ~ ');
        compile(fn);
        return { ...c, f: fn, text: d.join(' ~ ') };
      });
      return { ...base, type: 'pick', choices: cs, view: nums(need('view')) };
    }
    case 'match': {
      const params = need('params')
        .split(';')
        .map((s) => {
          const [k, ...r] = s.trim().split(/\s+/);
          const [min, max, step, v] = r.map(Number);
          return { k, min, max, step, v };
        });
      compile(need('f'), ['x', ...params.map((p) => p.k)]);
      return {
        ...base,
        type: 'match',
        f: need('f'),
        params,
        target: Object.fromEntries(
          need('target')
            .split(/\s+/)
            .map((s) => {
              const [k, v] = s.split('=');
              return [k, Number(v)];
            }),
        ),
        view: nums(need('view')),
      };
    }
    case 'place':
      return {
        ...base,
        type: 'place',
        draw: f.draw ?? [],
        start: nums(need('start')) as [number, number],
        target: nums(need('target')) as [number, number],
        tol: Number(f.tol?.[0] ?? 0.25),
        view: nums(f.view?.[0] ?? '-4 4 -3 3'),
      };
    case 'bug': {
      const s = snippet(body);
      return {
        ...base,
        prompt: rest.replace(/```[\s\S]*?```/, '').trim(),
        type: 'bug',
        code: s.code.split('\n'),
        lang: s.lang,
        line: Number(need('bug')),
        fix: need('fix'),
      };
    }
  }
  throw new Error(`Unknown exercise type "${m[1]}"`);
}

export function parseLesson(raw: string, file = 'lesson'): Lesson {
  try {
    const [head, ...secs] = raw.replace(/\r/g, '').split(/^## /m);
    const t = head.match(/^# (.+?) \| (.+)$/m);
    if (!t) throw new Error('Missing "# id | Title"');
    const meta = Object.fromEntries([...head.matchAll(/^(\w+): (.*)$/gm)].map((m) => [m[1], m[2].trim()]));
    const sec: Record<string, string> = {},
      heads: Record<string, string> = {},
      exercises: Exercise[] = [];
    for (const s of secs) {
      const i = s.indexOf('\n'),
        title = s.slice(0, i).trim(),
        body = s.slice(i + 1).trim(),
        key = title.split(/[ :]/)[0];
      if (key === 'exercise') exercises.push(exercise(title.slice(9), body, exercises.length + 1));
      else {
        sec[key] = body;
        heads[key] = title.slice(key.length + 1).trim();
      }
    }
    for (const k of [
      'what',
      'why',
      'intuition',
      'math',
      'formula',
      'try',
      'application',
      'unity',
      'graph',
      'hlsl',
      'mistakes',
      'check',
    ])
      if (!sec[k]) throw new Error(`Missing section "## ${k}"`);
    const formulas: Formula[] = sec.formula
      .split(/^(?=\$\$)/m)
      .filter((x) => x.trim())
      .map((b) => {
        const m = b.match(/^\$\$([\s\S]+?)\$\$/);
        if (!m) throw new Error('Formula block must start with $$');
        return { tex: m[1].trim(), vars: [...b.matchAll(/^- (.+?) = (.+)$/gm)].map((v) => [v[1], v[2]]) };
      });
    const check: Quiz[] = sec.check
      .split(/^\? /m)
      .filter((x) => x.trim())
      .map((b) => ({ prompt: b.split('\n- [')[0].trim(), choices: choices(b) }));
    const graphRows = [...sec.graph.matchAll(/^> (.+)$/gm)].map((m) => m[1]);
    const [demo, preset] = (meta.demo ?? '').split(/ (?=\{)/);
    return {
      id: t[1],
      title: t[2],
      path: Number(meta.path),
      minutes: Number(meta.minutes),
      topics: list(meta.topics),
      prereqs: list(meta.prereqs),
      demo,
      preset: preset ? JSON.parse(preset) : {},
      what: sec.what,
      why: sec.why,
      intuition: sec.intuition,
      math: sec.math,
      formulas,
      tries: sec.try,
      application: { title: heads.application, body: sec.application },
      unity: snippet(sec.unity),
      graph: { text: sec.graph.replace(/^> .+$/gm, '').trim(), rows: graphRows },
      hlsl: snippet(sec.hlsl),
      mistakes: [...sec.mistakes.matchAll(/^- (.+?) :: (.+)$/gm)].map((m) => ({ wrong: m[1], fix: m[2] })),
      exercises,
      check,
    };
  } catch (e) {
    throw new Error(`${file}: ${(e as Error).message}`);
  }
}
