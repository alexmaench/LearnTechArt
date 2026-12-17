/** Type-in function plotter that speaks shader functions. */
import { useMemo, useRef, useState, type PointerEvent as RPE } from 'react';
import { C } from '../engine/palette';
import { Plot } from '../engine/plot';
import { DPR, reducedMotion, useLoop, useSize } from '../engine/useStage';
import { compile, FUNCTION_NAMES, type Fn } from '../lib/expr';
import { fmt } from '../lib/vmath';
const COL = [C.a, C.b, C.r, C.hot],
  EX: [string, string[]][] = [
    ['Pulse', ['pow(saturate(sin(x*3 - t*3)), 4)', 'sin(x*3 - t*3)']],
    ['Soft window', ['smoothstep(-1, -0.5, x) * (1 - smoothstep(0.5, 1, x))']],
    ['Triangle wave', ['abs(frac(x) * 2 - 1)', 'frac(x)']],
    ['Damped spring', ['1 - exp(-2*x) * cos(8*x)']],
    ['1D FBM', ['noise(x + t) * 0.5 + noise(2*(x + t)) * 0.25 + noise(4*(x + t)) * 0.125', 'noise(x + t) * 0.5']],
  ];
export function Grapher() {
  const [src, setSrc] = useState(EX[0][1]),
    [v, setV] = useState({ x: 0, y: 0, s: 3 }),
    [run, setRun] = useState(!reducedMotion()),
    cv = useRef<HTMLCanvasElement>(null),
    size = useSize(cv),
    clock = useRef({ t: 0 }),
    mouse = useRef<number | null>(null),
    drag = useRef<{ x: number; y: number; v: typeof v } | null>(null);
  const fs = useMemo(
      () =>
        src.map((s): { f?: Fn; e?: string } => {
          if (!s.trim()) return {};
          try {
            return { f: compile(s) };
          } catch (e) {
            return { e: (e as Error).message };
          }
        }),
      [src],
    ),
    moves = src.some((s) => /\bt\b/.test(s));
  useLoop(
    cv,
    (t) => {
      const el = cv.current,
        c = el?.getContext('2d');
      if (!el || !c || !size.w) return;
      const d = DPR();
      el.width = size.w * d;
      el.height = size.h * d;
      c.setTransform(d, 0, 0, d, 0, 0);
      const g = new Plot(c, size.w, size.h, {
        x: [v.x - v.s, v.x + v.s],
        y: [v.y - v.s * 0.1, v.y + v.s * 0.1],
        equal: true,
      });
      g.clear();
      g.axes();
      fs.forEach(({ f }, i) => f && g.fn((x) => f({ x, t }), COL[i], 2.5));
      if (mouse.current !== null && !drag.current) {
        const x = g.x0 + mouse.current * (g.x1 - g.x0);
        g.seg([x, g.y0], [x, g.y1], C.axis, 1);
        fs.forEach(({ f }, i) => {
          if (!f) return;
          const y = f({ x, t });
          if (Number.isFinite(y)) g.dot([x, y], COL[i], 5, `(${fmt(x)}, ${fmt(y)})`);
        });
      }
    },
    run,
    clock,
    [fs, v, size, run],
  );
  const pos = (e: RPE) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { u: (e.clientX - r.left) / r.width, k: (2 * v.s) / r.width };
  };
  return (
    <div className="demo">
      <div className="demo-main">
        <div className="demo-stage demo-tall">
          <canvas
            ref={cv}
            className="absolute inset-0 h-full w-full cursor-grab touch-pan-y active:cursor-grabbing"
            role="img"
            aria-label="Graph of your functions"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = { x: e.clientX, y: e.clientY, v };
            }}
            onPointerUp={() => {
              drag.current = null;
            }}
            onPointerLeave={() => {
              mouse.current = null;
            }}
            onPointerMove={(e) => {
              const { u, k } = pos(e);
              mouse.current = u;
              const d = drag.current;
              if (d) setV({ ...d.v, x: d.v.x - (e.clientX - d.x) * k, y: d.v.y + (e.clientY - d.y) * k });
              else if (!run) setV({ ...v });
            }}
          />
        </div>
      </div>
      <div className="demo-side">
        <p className="text-[15px] leading-snug text-mute">
          Type any expression in x and t (seconds). Drag to pan, point to read values.
        </p>
        {src.map((s, i) => (
          <label key={i} className="expr" style={{ color: COL[i] }}>
            y =
            <input
              id={'expr-' + i}
              value={s}
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              aria-label={`Function ${i + 1}`}
              onChange={(e) => setSrc(src.map((q, j) => (j === i ? e.target.value : q)))}
            />
            {src.length > 1 && (
              <button
                type="button"
                className="btn btn-quiet"
                aria-label={`Remove function ${i + 1}`}
                onClick={() => setSrc(src.filter((_, j) => j !== i))}
              >
                Remove
              </button>
            )}
            {fs[i].e && <em>{fs[i].e}</em>}
          </label>
        ))}
        <div className="flex flex-wrap gap-2">
          {src.length < 4 && (
            <button className="btn" onClick={() => setSrc([...src, ''])}>
              Add function
            </button>
          )}
          <button className="btn" onClick={() => setV({ ...v, s: Math.max(0.05, v.s / 1.5) })}>
            Zoom in
          </button>
          <button className="btn" onClick={() => setV({ ...v, s: Math.min(500, v.s * 1.5) })}>
            Zoom out
          </button>
          <button className="btn" onClick={() => setV({ x: 0, y: 0, s: 3 })}>
            Centre
          </button>
          {moves && (
            <button className="btn" onClick={() => setRun(!run)}>
              {run ? 'Pause t' : 'Play t'}
            </button>
          )}
        </div>
        <div>
          <h3 className="mb-2">Load an example</h3>
          <div className="flex flex-wrap gap-2">
            {EX.map(([n, e]) => (
              <button key={n} className="btn" onClick={() => setSrc(e)}>
                {n}
              </button>
            ))}
          </div>
        </div>
        <details>
          <summary>Available functions</summary>
          <p className="mt-2 font-mono text-[13px] leading-relaxed text-mute">
            {FUNCTION_NAMES.join(', ')}. Constants: pi, tau, e. Powers: x^2.
          </p>
        </details>
      </div>
    </div>
  );
}
