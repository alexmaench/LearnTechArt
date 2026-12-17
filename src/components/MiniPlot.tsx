import { useEffect, useRef } from 'react';
import { Plot } from '../engine/plot';
import { DPR, useSize } from '../engine/useStage';
/** Static canvas figure that redraws when its inputs change. */
export function MiniPlot({
  view,
  draw,
  dep,
  className = '',
  label,
}: {
  view: number[];
  draw: (g: Plot) => void;
  dep: unknown;
  className?: string;
  label: string;
}) {
  const cv = useRef<HTMLCanvasElement>(null),
    { w, h } = useSize(cv);
  useEffect(() => {
    const el = cv.current,
      c = el?.getContext('2d');
    if (!el || !c || !w) return;
    const d = DPR();
    el.width = w * d;
    el.height = h * d;
    c.setTransform(d, 0, 0, d, 0, 0);
    const g = new Plot(c, w, h, { x: [view[0], view[1]], y: [view[2], view[3]], pad: 12 });
    g.clear();
    draw(g);
  }, [w, h, dep]); // eslint-disable-line
  return <canvas ref={cv} className={'block w-full ' + className} role="img" aria-label={label} />;
}
