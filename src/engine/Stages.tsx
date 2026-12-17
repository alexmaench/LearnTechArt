import { useEffect, useRef, useState, type RefObject } from 'react';
import { buildFragment, ShaderRunner } from './hlsl';
import { Plot } from './plot';
import { DPR, useLoop, useSize } from './useStage';
import type { Demo2D, DemoShader, H, P, Scene } from './types';

interface Props<D> {
  demo: D;
  p: P;
  h: H;
  running: boolean;
  clock: RefObject<{ t: number }>;
  mem: RefObject<Record<string, any>>;
}
export const UNIT = { x: [0, 1] as [number, number], y: [0, 1] as [number, number] };

export function Stage2D({ demo, p, h, running, clock, mem }: Props<Demo2D>) {
  const cv = useRef<HTMLCanvasElement>(null),
    size = useSize(cv);
  const [failed, setFailed] = useState('');
  useLoop(
    cv,
    (t, dt) => {
      const el = cv.current,
        ctx = el?.getContext('2d');
      if (!el || !ctx || !size.w) return;
      const d = DPR(),
        W = Math.round(size.w * d),
        H = Math.round(size.h * d);
      if (el.width !== W || el.height !== H) {
        el.width = W;
        el.height = H;
      }
      ctx.setTransform(d, 0, 0, d, 0, 0);
      const g = new Plot(ctx, size.w, size.h, demo.view ?? UNIT);
      g.clear();
      try {
        demo.draw({ g, p, h, t, dt, mem: mem.current } as Scene);
        if (failed) setFailed('');
      } catch (e) {
        if (!failed) setFailed((e as Error).message);
      }
    },
    running,
    clock,
    [p, h, size, demo],
  );
  return (
    <>
      <canvas ref={cv} className="absolute inset-0 h-full w-full" role="img" aria-label={demo.title} />
      {failed && <p className="stage-error">This figure hit a problem ({failed}). Press Reset to restore it.</p>}
    </>
  );
}

export function ShaderStage({ demo, p, h, running, clock, mem }: Props<DemoShader>) {
  const uniforms = demo.params.map((q) => q.k),
    vecs = (demo.handles ?? []).map((q) => q.k);
  return (
    <>
      <ShaderCanvas
        hlsl={demo.hlsl}
        p={p}
        h={h}
        uniforms={uniforms}
        vecs={vecs}
        running={running}
        clock={clock}
        label={demo.title}
      />
      {demo.overlay && <Overlay demo={demo} p={p} h={h} running={running} clock={clock} mem={mem} />}
    </>
  );
}
function Overlay({ demo, p, h, running, clock, mem }: Props<DemoShader>) {
  const cv = useRef<HTMLCanvasElement>(null),
    size = useSize(cv);
  useLoop(
    cv,
    (t, dt) => {
      const el = cv.current,
        ctx = el?.getContext('2d');
      if (!el || !ctx || !size.w) return;
      const d = DPR();
      el.width = size.w * d;
      el.height = size.h * d;
      ctx.setTransform(d, 0, 0, d, 0, 0);
      demo.overlay!({ g: new Plot(ctx, size.w, size.h, demo.view ?? UNIT), p, h, t, dt, mem: mem.current });
    },
    running,
    clock,
    [p, h, size, demo],
  );
  return <canvas ref={cv} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden />;
}

export function ShaderCanvas({
  hlsl,
  p = {},
  h = {},
  uniforms = [],
  vecs = [],
  running,
  clock,
  label,
  onError,
  mouse,
}: {
  hlsl: string;
  p?: P;
  h?: H;
  uniforms?: string[];
  vecs?: string[];
  running: boolean;
  clock: RefObject<{ t: number }>;
  label: string;
  onError?: (e: string) => void;
  mouse?: boolean;
}) {
  const cv = useRef<HTMLCanvasElement>(null),
    size = useSize(cv),
    run = useRef<ShaderRunner | null>(null);
  const [error, setError] = useState(''),
    m = useRef<[number, number]>([0.5, 0.5]),
    [ok, setOk] = useState(0);
  useEffect(() => {
    const el = cv.current!;
    try {
      run.current = new ShaderRunner(el);
      setOk((n) => n + 1);
    } catch (e) {
      setError((e as Error).message);
    }
    return () => {
      run.current = null;
    };
  }, []);
  useEffect(() => {
    if (!run.current) return;
    const e = run.current.compile(buildFragment(hlsl, uniforms, vecs));
    setError(e);
    onError?.(e);
    if (!e) setOk((n) => n + 1);
  }, [hlsl, !!ok]);
  useLoop(
    cv,
    (t) => {
      const el = cv.current;
      if (!el || !size.w || !run.current) return;
      const d = Math.min(DPR(), 1.5),
        W = Math.round(size.w * d),
        H = Math.round(size.h * d);
      if (el.width !== W || el.height !== H) {
        el.width = W;
        el.height = H;
      }
      run.current.render({ ...p, ...h, Mouse: m.current }, t);
    },
    running,
    clock,
    [p, h, size, ok],
  );
  return (
    <>
      <canvas
        ref={cv}
        className="absolute inset-0 h-full w-full"
        role="img"
        aria-label={label}
        onPointerMove={
          mouse
            ? (e) => {
                const r = e.currentTarget.getBoundingClientRect();
                m.current = [(e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height];
              }
            : undefined
        }
      />
      {error && !onError && <p className="stage-error whitespace-pre-wrap">{error}</p>}
    </>
  );
}
