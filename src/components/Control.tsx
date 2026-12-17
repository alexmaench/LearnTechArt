import { useId } from 'react';
import type { Param } from '../engine/types';
const show = (v: number, step: number) =>
  v.toFixed(Math.max(0, Math.min(4, -Math.floor(Math.log10(step) + 1e-9)))).replace('-', '−');

export function Control({ q, v, onChange }: { q: Param; v: number; onChange: (v: number) => void }) {
  const id = useId();
  if ('options' in q)
    return (
      <fieldset className="seg">
        <legend>{q.label}</legend>
        <div>
          {q.options.map((o, i) => (
            <button type="button" key={o} aria-pressed={v === i} onClick={() => onChange(i)}>
              {o}
            </button>
          ))}
        </div>
      </fieldset>
    );
  if ('toggle' in q)
    return (
      <label className="toggle">
        <input type="checkbox" checked={!!v} onChange={(e) => onChange(+e.target.checked)} />
        <span>{q.label}</span>
      </label>
    );
  return (
    <div className="slider">
      <label htmlFor={id}>{q.label}</label>
      <output htmlFor={id}>
        {show(v, q.step)}
        {q.unit ?? ''}
      </output>
      <input
        id={id}
        type="range"
        min={q.min}
        max={q.max}
        step={q.step}
        value={v}
        onChange={(e) => onChange(+e.target.value)}
        style={{ '--f': `${((v - q.min) / (q.max - q.min)) * 100}%` } as any}
      />
    </div>
  );
}
