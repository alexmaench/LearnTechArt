import { useMemo, useRef, useState, type PointerEvent as RPE } from 'react';
import type { Exercise, Choice } from '../../content/types';
import { fitView } from '../../engine/plot';
import { C } from '../../engine/palette';
import { useSize } from '../../engine/useStage';
import { compile, evaluate } from '../../lib/expr';
import { highlight } from '../../lib/highlight';
import { Inline } from '../../lib/rich';
import { fmt, type V2 } from '../../lib/vmath';
import { Control } from '../Control';
import { MiniPlot } from '../MiniPlot';
import type { Verdict } from './ExerciseCard';

type Of<T> = Extract<Exercise, { type: T }>;
interface Props<T> {
  ex: Of<T>;
  submit: (v: Verdict) => void;
  locked: boolean;
  clear: () => void;
}
const Check = ({ onClick, disabled }: { onClick: () => void; disabled: boolean }) => (
  <button className="btn btn-main" onClick={onClick} disabled={disabled}>
    Check answer
  </button>
);

/** Deterministic shuffle, so the right option is not always in the authored position but never jumps on re-render. */
export function shuffled<T>(xs: T[], seed: string): T[] {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    const j = (h >>> 0) % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export function Choices({ ex, submit, locked }: Props<'mcq'>) {
  const [sel, set] = useState<Choice | null>(null),
    cs = useMemo(() => shuffled(ex.choices, ex.prompt), [ex]);
  return (
    <div className="choices">
      {cs.map((c) => (
        <button
          key={c.text}
          disabled={locked}
          className={sel === c ? (c.ok ? 'is-ok' : 'is-no') : ''}
          aria-pressed={sel === c}
          onClick={() => {
            set(c);
            submit({ ok: c.ok, why: c.why });
          }}
        >
          <Inline>{c.text}</Inline>
        </button>
      ))}
    </div>
  );
}
export function Numeric({ ex, submit, locked, clear }: Props<'num'>) {
  const [s, set] = useState('');
  const go = () => {
    let x: number;
    try {
      x = evaluate(
        s
          .replace(/−/g, '-')
          .replace(/(\d),(\d)/g, '$1.$2')
          .replace(/°|\s*[a-z/²]+$/i, (m) => (/(pi|tau|e)$/i.test(m) ? m : '')),
      );
    } catch {
      return submit({
        ok: false,
        why: 'That does not read as a number. You can type a value like `0.75` or an expression like `3/4` or `sqrt(2)/2`.',
      });
    }
    const near = (v: number) => Math.abs(x - v) <= ex.tol;
    if (near(ex.answer)) return submit({ ok: true, why: ex.because });
    const trap = ex.traps.find((t) => near(t.value));
    submit({
      ok: false,
      why:
        trap?.why ??
        (near(-ex.answer)
          ? 'The size is right but the sign is flipped. Check the order of the subtraction or the direction of the axis.'
          : x > ex.answer
            ? 'Your value is too high. Work through it one step at a time, or open a hint.'
            : 'Your value is too low. Work through it one step at a time, or open a hint.'),
    });
  };
  return (
    <form
      className="answer"
      onSubmit={(e) => {
        e.preventDefault();
        if (s.trim()) go();
      }}
    >
      <input
        value={s}
        disabled={locked}
        inputMode="text"
        aria-label="Your answer"
        placeholder="Number or expression"
        onChange={(e) => {
          set(e.target.value);
          clear();
        }}
      />
      {ex.unit && <span>{ex.unit}</span>}
      <button className="btn btn-main" disabled={locked || !s.trim()}>
        Check answer
      </button>
    </form>
  );
}
const squash = (s: string) =>
  s
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/−/g, '-')
    .replace(/(\d)\.0+(?!\d)/g, '$1')
    .replace(/^\((.*)\)$/, '$1');
export function FillBlank({ ex, submit, locked, clear }: Props<'fill'>) {
  const [v, set] = useState<string[]>(ex.blanks.map(() => '')),
    parts = ex.template.split('___');
  const go = () => {
    const bad = ex.blanks.map((b, i) => (b.some((a) => squash(a) === squash(v[i])) ? -1 : i)).filter((i) => i >= 0);
    submit(
      bad.length
        ? {
            ok: false,
            why:
              bad.length === ex.blanks.length
                ? 'None of the blanks fit yet. Plug easy numbers in (0, 0.5, 1) and check what the line should return.'
                : `Blank ${bad.map((i) => i + 1).join(' and ')} does not fit yet; the rest is right.`,
          }
        : { ok: true, why: ex.because },
    );
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        go();
      }}
    >
      <div className="fill">
        {parts.map((p, i) => (
          <span key={i}>
            {highlight(p)}
            {i < parts.length - 1 && (
              <input
                value={v[i]}
                disabled={locked}
                size={Math.max(5, v[i].length + 1)}
                aria-label={`Blank ${i + 1}`}
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                onChange={(e) => {
                  set(v.map((q, j) => (j === i ? e.target.value : q)));
                  clear();
                }}
              />
            )}
          </span>
        ))}
      </div>
      <button className="btn btn-main" disabled={locked || v.some((q) => !q.trim())}>
        Check answer
      </button>
    </form>
  );
}
export function PickCurve({ ex, submit, locked }: Props<'pick'>) {
  const [sel, set] = useState<string>(''),
    cs = useMemo(() => shuffled(ex.choices, ex.prompt), [ex]);
  return (
    <div className="picks">
      {cs.map((c, i) => {
        const f = compile(c.f);
        return (
          <button
            key={c.f}
            disabled={locked}
            aria-pressed={sel === c.f}
            className={sel === c.f ? (c.ok ? 'is-ok' : 'is-no') : ''}
            onClick={() => {
              set(c.f);
              submit({ ok: c.ok, why: c.why });
            }}
          >
            <MiniPlot
              view={ex.view}
              dep={c.f}
              className="h-32"
              label={`Curve ${'ABCD'[i]}`}
              draw={(g) => {
                g.axes({ labels: false });
                g.fn((x) => f({ x, t: 0 }), C.a, 2.5, [], ex.view[0], ex.view[1]);
              }}
            />
            <span>
              Curve {'ABCD'[i]}
              {c.text && `: ${c.text}`}
            </span>
          </button>
        );
      })}
    </div>
  );
}
export function MatchCurve({ ex, submit, locked, clear }: Props<'match'>) {
  const [p, set] = useState<Record<string, number>>(() => Object.fromEntries(ex.params.map((q) => [q.k, q.v])));
  const f = useMemo(() => compile(ex.f, ['x', ...ex.params.map((q) => q.k)]), [ex]);
  const err = useMemo(() => {
    let m = 0;
    for (let i = 0; i <= 200; i++) {
      const x = ex.view[0] + ((ex.view[1] - ex.view[0]) * i) / 200;
      m += Math.abs(f({ x, ...p }) - f({ x, ...ex.target }));
    }
    return m / 201 / (ex.view[3] - ex.view[2]);
  }, [p, f, ex]);
  const go = () =>
    submit(
      err < 0.012
        ? { ok: true, why: ex.because }
        : {
            ok: false,
            why: `The curves are still ${fmt(err * 100, 1)}% of the plot height apart on average. ${ex.params.map((q) => [q.k, Math.abs(p[q.k] - ex.target[q.k]) / (q.max - q.min)] as const).sort((a, b) => b[1] - a[1])[0][0]} is the furthest off.`,
          },
    );
  return (
    <div className="match">
      <div className="overflow-hidden rounded-md border border-line">
        <MiniPlot
          view={ex.view}
          dep={p}
          className="h-64"
          label="Target curve and your curve"
          draw={(g) => {
            g.axes();
            g.fn((x) => f({ x, ...ex.target }), C.b, 5, [], ex.view[0], ex.view[1]);
            g.fn((x) => f({ x, ...p }), C.a, 2.5, [], ex.view[0], ex.view[1]);
            g.label('target', g.w - 10, 16, C.b, 'right');
            g.label('yours', g.w - 10, 34, C.a, 'right');
          }}
        />
      </div>
      <div className="demo-controls">
        {ex.params.map((q) => (
          <Control
            key={q.k}
            q={{ ...q, label: q.k }}
            v={p[q.k]}
            onChange={(v) => {
              if (!locked) {
                set({ ...p, [q.k]: v });
                clear();
              }
            }}
          />
        ))}
        <Check onClick={go} disabled={locked} />
      </div>
    </div>
  );
}
export function PlacePoint({ ex, submit, locked, clear }: Props<'place'>) {
  const [at, set] = useState<V2>(ex.start),
    box = useRef<HTMLDivElement>(null),
    size = useSize(box);
  const spec = { x: [ex.view[0], ex.view[1]] as V2, y: [ex.view[2], ex.view[3]] as V2, equal: true },
    v = fitView(spec, size.w || 1, size.h || 1);
  const move = (p: V2) => {
    if (!locked) {
      set([Math.round(p[0] * 20) / 20, Math.round(p[1] * 20) / 20]);
      clear();
    }
  };
  const drag = (e: RPE) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const r = box.current!.getBoundingClientRect();
    move([
      v.x0 + ((e.clientX - r.left) / r.width) * (v.x1 - v.x0),
      v.y1 - ((e.clientY - r.top) / r.height) * (v.y1 - v.y0),
    ]);
  };
  const go = () => {
    const dx = ex.target[0] - at[0],
      dy = ex.target[1] - at[1],
      ok = Math.hypot(dx, dy) <= ex.tol;
    submit({
      ok,
      why: ok
        ? ex.because
        : `You placed it at (${fmt(at[0])}, ${fmt(at[1])}). ${[Math.abs(dx) > ex.tol / 2 && `x needs to be ${dx > 0 ? 'larger' : 'smaller'}`, Math.abs(dy) > ex.tol / 2 && `y needs to be ${dy > 0 ? 'larger' : 'smaller'}`].filter(Boolean).join(' and ') || 'You are very close'}.`,
    });
  };
  const key: Record<string, V2> = {
    ArrowLeft: [-0.1, 0],
    ArrowRight: [0.1, 0],
    ArrowUp: [0, 0.1],
    ArrowDown: [0, -0.1],
  };
  return (
    <>
      <div ref={box} className="relative h-72 overflow-hidden rounded-md border border-line">
        {size.w > 0 && (
          <MiniPlot
            view={[v.x0, v.x1, v.y0, v.y1]}
            dep={[at, locked]}
            className="h-full"
            label="Grid with the given vectors"
            draw={(g) => {
              Object.assign(g, v);
              g.axes();
              for (const d of ex.draw) {
                const [k, a, b, c, e, col, ...l] = d.split(/\s+/),
                  q = [a, b, c, e].map(Number),
                  cc = (C as any)[col] ?? C.mute;
                if (k === 'vec') g.arrow([q[0], q[1]], [q[2], q[3]], cc, l.join(' '));
                if (k === 'line') g.seg([q[0], q[1]], [q[2], q[3]], cc, 3);
                if (k === 'circle') g.circle([q[0], q[1]], q[2], cc);
                if (k === 'dot') g.dot([q[0], q[1]], cc, 6, l.join(' '));
              }
              if (locked) g.circle(ex.target, ex.tol, C.a, 2);
            }}
          />
        )}
        <button
          type="button"
          className="handle"
          aria-label="Your point; drag it or use the arrow keys"
          style={{
            left: `${((at[0] - v.x0) / (v.x1 - v.x0)) * 100}%`,
            top: `${((v.y1 - at[1]) / (v.y1 - v.y0)) * 100}%`,
            color: C.r,
          }}
          onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
          onPointerMove={drag}
          onKeyDown={(e) => {
            const d = key[e.key];
            if (d) {
              e.preventDefault();
              move([at[0] + d[0], at[1] + d[1]]);
            }
          }}
        />
      </div>
      <div className="answer">
        <span>
          Your point: ({fmt(at[0])}, {fmt(at[1])})
        </span>
        <Check onClick={go} disabled={locked} />
      </div>
    </>
  );
}
export function BugHunt({ ex, submit, locked }: Props<'bug'>) {
  const [sel, set] = useState(0);
  return (
    <div className="bug">
      {ex.code.map((l, i) => (
        <button
          key={i}
          disabled={locked || !l.trim()}
          className={sel === i + 1 ? (sel === ex.line ? 'is-ok' : 'is-no') : ''}
          onClick={() => {
            set(i + 1);
            const ok = i + 1 === ex.line;
            submit({
              ok,
              why: ok
                ? `${ex.because} Fixed line: \`${ex.fix}\``
                : `Line ${i + 1} does what it should. Trace the values through the snippet once more.`,
            });
          }}
        >
          <i>{i + 1}</i>
          <code>{highlight(l || ' ')}</code>
        </button>
      ))}
    </div>
  );
}
