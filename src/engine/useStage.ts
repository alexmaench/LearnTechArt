/** Sizing, visibility and animation clock shared by every canvas in the app. */
import { useEffect, useRef, useState, type RefObject } from 'react';

export function useSize(ref: RefObject<HTMLElement | null>) {
  const [size, set] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => set({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return size;
}
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Calls `frame(t, dt)` every animation frame while running and on screen, and once whenever `deps` change. */
export function useLoop(
  ref: RefObject<HTMLElement | null>,
  frame: (t: number, dt: number) => void,
  running: boolean,
  clock: RefObject<{ t: number }>,
  deps: unknown[],
) {
  const cb = useRef(frame);
  cb.current = frame;
  useEffect(() => {
    cb.current(clock.current.t, 0);
  }, deps); // eslint-disable-line
  useEffect(() => {
    const el = ref.current;
    if (!running || !el) return;
    let id = 0,
      last = 0,
      seen = false;
    const tick = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0; // clamp: a background tab must not explode a simulation
      last = now;
      clock.current.t += dt;
      cb.current(clock.current.t, dt);
      id = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting === seen) return;
      seen = e.isIntersecting;
      cancelAnimationFrame(id);
      last = 0;
      if (seen) id = requestAnimationFrame(tick);
    });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(id);
    };
  }, [running, ref, clock]);
}
export const DPR = () => Math.min(2, devicePixelRatio || 1);
