/** The whole course as a node graph: each row is a path, wires are prerequisites. */
import { useState } from 'react';
import { BY_ID, lessonsIn, PATHS } from '../content';
import { go } from '../lib/router';
import { useProgress } from '../lib/progress';

const W = 118,
  H = 60,
  GX = 13,
  ROW = 104,
  L = 8;
const wrap = (s: string) => {
  const out = [''];
  for (const w of s.split(' ')) {
    const l = out[out.length - 1];
    if ((l + ' ' + w).trim().length > 16 && l) out.push(w);
    else out[out.length - 1] = (l + ' ' + w).trim();
  }
  return out.length > 3 ? [out[0], out[1], out.slice(2).join(' ').slice(0, 14) + '…'] : out;
};
export function CurriculumMap() {
  const pr = useProgress(),
    [hot, setHot] = useState('');
  const pos = new Map<string, [number, number]>();
  let cols = 0;
  PATHS.forEach((p, r) =>
    lessonsIn(p.n).forEach((l, c) => {
      pos.set(l.id, [L + c * (W + GX), r * ROW + 30]);
      cols = Math.max(cols, c + 1);
    }),
  );
  const width = L * 2 + cols * (W + GX) - GX,
    height = PATHS.length * ROW + 4;
  const wires = [...pos]
    .flatMap(([id, b]) => BY_ID.get(id)!.prereqs.map((q) => ({ id, q, a: pos.get(q)!, b })))
    .filter((w) => w.a);
  const ids = [...pos.keys()];
  return (
    <div className="map" tabIndex={-1}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="group" aria-label="Curriculum map">
        {wires.map(({ id, q, a, b }) => {
          const same = a[1] === b[1],
            on = hot === id || hot === q || (!hot && pr.next?.id === id);
          if (!same && !on) return null; // cross-path wires appear while tracing a lesson, so the map stays readable
          const x1 = a[0] + (same ? W : W / 2),
            y1 = a[1] + (same ? H / 2 : H),
            x2 = b[0] + (same ? 0 : W / 2),
            y2 = b[1] + (same ? H / 2 : 0),
            m = same ? (x2 - x1) / 2 : 0,
            k = same ? 0 : Math.min(46, (y2 - y1) / 2);
          const d =
            same && x2 - x1 > GX + 2
              ? `M${a[0] + W / 2} ${a[1] + H}C${a[0] + W / 2} ${a[1] + H + 16} ${b[0] + W / 2} ${b[1] + H + 16} ${b[0] + W / 2} ${b[1] + H}`
              : `M${x1} ${y1}C${x1 + m} ${y1 + k} ${x2 - m} ${y2 - k} ${x2} ${y2}`;
          return (
            <path
              key={id + q}
              d={d}
              className={'wire-p ' + (on ? 'is-hot' : '') + (pr.done(q) ? ' is-live' : '') + (same ? '' : ' is-long')}
            />
          );
        })}
        {PATHS.map((p, r) => (
          <text key={p.n} x={L} y={r * ROW + 18} className="map-path">
            {p.title}
          </text>
        ))}
        {ids.map((id) => {
          const [x, y] = pos.get(id)!,
            l = BY_ID.get(id)!,
            s = pr.status(l),
            rows = wrap(l.title),
            f = pr.fraction(l);
          return (
            <a
              key={id}
              href={'#lesson-' + id}
              className={`map-node is-${s} ${pr.next?.id === id ? 'is-next' : ''}`}
              onMouseEnter={() => setHot(id)}
              onMouseLeave={() => setHot('')}
              onFocus={() => setHot(id)}
              onBlur={() => setHot('')}
              onClick={(e) => {
                e.preventDefault();
                go('lesson', id);
              }}
            >
              <title>
                {l.title}
                {l.prereqs.length ? `. Needs: ${l.prereqs.map((q) => BY_ID.get(q)?.title).join(', ')}` : ''}
              </title>
              <rect x={x} y={y} width={W} height={H} rx={5} />
              {f > 0 && <rect x={x + 1} y={y + H - 4} width={(W - 2) * f} height={3} className="map-bar" />}
              {rows.map((t, i) => (
                <text key={i} x={x + 10} y={y + 35 - (rows.length - 1) * 7.5 + i * 15}>
                  {t}
                </text>
              ))}
            </a>
          );
        })}
      </svg>
    </div>
  );
}
