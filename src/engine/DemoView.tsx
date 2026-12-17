/** Wraps any demo with its stage, draggable handles, controls, live readouts and code panel. */
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as RPE } from 'react';
import { CodeBlock } from '../components/CodeBlock';
import { NodeRows } from '../components/NodeRows';
import { Control } from '../components/Control';
import { Tex } from '../lib/rich';
import { fitView } from './plot';
import { ShaderStage, Stage2D, UNIT } from './Stages';
import { defaults, handleDefaults, type Demo, type H, type Handle, type P } from './types';
import { reducedMotion, useSize } from './useStage';
const ThreeStage = lazy(() => import('./ThreeStage'));

export function DemoView({
  demo,
  preset,
  code = true,
  wide = false,
}: {
  demo: Demo;
  preset?: P;
  code?: boolean;
  wide?: boolean;
}) {
  const [p, setP] = useState<P>(() => defaults(demo, preset)),
    [h, setH] = useState<H>(() => handleDefaults(demo));
  const [running, setRunning] = useState(() => !!demo.animated && !reducedMotion());
  const clock = useRef({ t: 0 }),
    mem = useRef<Record<string, any>>({});
  const stage = useRef<HTMLDivElement>(null),
    size = useSize(stage);
  const restart = useCallback(() => {
    clock.current.t = 0;
    mem.current = {};
  }, []);
  const change = (k: string, v: number) => {
    if (demo.restartOnChange) restart();
    setP((o) => ({ ...o, [k]: v, ...demo.link?.(k, v) }));
  };
  const reset = () => {
    restart();
    setP(defaults(demo, preset));
    setH(handleDefaults(demo));
  };

  const snippet = !demo.hlsl ? '' : typeof demo.hlsl === 'string' ? withProperties(demo, p, h) : demo.hlsl(p, h);
  const formula = typeof demo.tex === 'function' ? demo.tex(p, h) : demo.tex;
  return (
    <div className={'demo ' + (wide ? 'demo-wide' : '')}>
      <div className="demo-main">
        <div ref={stage} className={'demo-stage ' + (demo.tall ? 'demo-tall' : '')}>
          {demo.kind === '2d' && <Stage2D {...{ demo, p, h, running, clock, mem }} />}
          {demo.kind === 'shader' && <ShaderStage {...{ demo, p, h, running, clock, mem }} />}
          {demo.kind === '3d' && (
            <Suspense fallback={<p className="stage-error">Loading the 3D view…</p>}>
              <ThreeStage {...{ demo, p, running, clock }} />
            </Suspense>
          )}
          {size.w > 0 &&
            demo.handles?.map((q) => (
              <HandleDot
                key={q.k}
                q={q}
                at={h[q.k]}
                demo={demo}
                size={size}
                onMove={(v) => setH((o) => ({ ...o, [q.k]: q.snap ? q.snap(v, o, p) : v }))}
              />
            ))}
        </div>
        {demo.readouts && (
          <Readouts
            get={() => demo.readouts!({ p, h, t: clock.current.t, mem: mem.current })}
            live={running}
            dep={[p, h]}
          />
        )}
      </div>
      <div className="demo-side">
        <p className="text-[15px] leading-snug text-mute">{demo.hint}</p>
        <div className="demo-controls">
          {demo.params
            .filter((q) => !q.when || q.when(p))
            .map((q) => (
              <Control key={q.k} q={q} v={p[q.k]} onChange={(v) => change(q.k, v)} />
            ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {demo.animated && (
            <button className="btn" onClick={() => setRunning(!running)}>
              {running ? 'Pause' : 'Play'}
            </button>
          )}
          {demo.animated && (
            <button
              className="btn"
              onClick={() => {
                restart();
                setP({ ...p });
              }}
            >
              Restart
            </button>
          )}
          <button className="btn" onClick={reset}>
            Reset values
          </button>
        </div>
        {formula && (
          <div className="demo-formula">
            {formula.split('\\qquad').map((f, i) => (
              <Tex block key={i}>
                {f}
              </Tex>
            ))}
          </div>
        )}
      </div>
      {code && (snippet || demo.graph) && (
        <div className="demo-code">
          {demo.graph && (
            <details open={wide}>
              <summary>Shader Graph version</summary>
              <NodeRows rows={demo.graph} />
            </details>
          )}
          {snippet && (
            <details open={wide}>
              <summary>{demo.kind === 'shader' ? 'HLSL running in this figure' : 'HLSL version'}</summary>
              <CodeBlock code={snippet} lang="hlsl" sandbox={demo.kind === 'shader' ? snippet : undefined} />
            </details>
          )}
        </div>
      )}
    </div>
  );
}
const num = (v: number) => {
  const s = String(+v.toFixed(4));
  return /[.e]/.test(s) ? s : s + '.0';
};
/** Shader source plus its current slider values as constants: paste-ready for Unity or the sandbox. */
function withProperties(demo: Demo, p: P, h: H) {
  const src = demo.hlsl as string;
  const props = [
    ...demo.params
      .filter((q) => new RegExp(`_${q.k}\\b`).test(src))
      .map((q) => `static const float _${q.k} = ${num(p[q.k])};`),
    ...(demo.handles ?? [])
      .filter((q) => new RegExp(`_${q.k}\\b`).test(src))
      .map((q) => `static const float2 _${q.k} = float2(${num(h[q.k][0])}, ${num(h[q.k][1])});`),
  ];
  return (props.length ? props.join('\n') + '\n\n' : '') + src.trim();
}

function Readouts({ get, live, dep }: { get: () => [string, string][]; live: boolean; dep: unknown[] }) {
  const [rows, set] = useState<[string, string][]>([]),
    g = useRef(get);
  g.current = get;
  useEffect(() => {
    const id = requestAnimationFrame(() => set(g.current()));
    return () => cancelAnimationFrame(id);
  }, dep);
  useEffect(() => {
    if (!live) return;
    const id = setInterval(() => set(g.current()), 120);
    return () => clearInterval(id);
  }, [live]);
  return (
    <dl className="readouts">
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function HandleDot({
  q,
  at,
  demo,
  size,
  onMove,
}: {
  q: Handle;
  at: [number, number];
  demo: Demo;
  size: { w: number; h: number };
  onMove: (v: [number, number]) => void;
}) {
  const v = useMemo(() => fitView(demo.view ?? UNIT, size.w, size.h), [demo, size]);
  const drag = (e: RPE<HTMLButtonElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const r = e.currentTarget.parentElement!.getBoundingClientRect();
    const u = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)),
      w = Math.min(1, Math.max(0, 1 - (e.clientY - r.top) / r.height));
    onMove([v.x0 + u * (v.x1 - v.x0), v.y0 + w * (v.y1 - v.y0)]);
  };
  const nudge = (dx: number, dy: number) =>
    onMove([at[0] + (dx * (v.x1 - v.x0)) / 60, at[1] + (dy * (v.y1 - v.y0)) / 60]);
  const keys: Record<string, [number, number]> = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, 1],
    ArrowDown: [0, -1],
  };
  return (
    <button
      type="button"
      className="handle"
      aria-label={`Drag ${q.label}, or use the arrow keys`}
      style={{
        left: `${((at[0] - v.x0) / (v.x1 - v.x0)) * 100}%`,
        top: `${(1 - (at[1] - v.y0) / (v.y1 - v.y0)) * 100}%`,
        color: q.color,
      }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={drag}
      onKeyDown={(e) => {
        const k = keys[e.key];
        if (k) {
          e.preventDefault();
          nudge(...k);
        }
      }}
    />
  );
}
