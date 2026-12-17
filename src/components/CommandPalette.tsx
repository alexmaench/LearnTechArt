import { useEffect, useMemo, useRef, useState } from 'react';
import { search } from '../lib/search';
const TRY = ['smoothstep', 'fwidth', 'curl', 'tangent space', 'soft particles', 'dissolve'];
export function CommandPalette({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState(''),
    [i, setI] = useState(0),
    hits = useMemo(() => search(q), [q]),
    box = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = box.current!;
    d.showModal();
    return () => d.close();
  }, []);
  const open = (url: string) => {
    location.hash = url;
    onClose();
  };
  return (
    <dialog
      ref={box}
      className="palette"
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === box.current) onClose();
      }}
      aria-label="Search"
    >
      <input
        autoFocus
        value={q}
        placeholder="A concept, function or effect"
        aria-label="Search lessons, functions and playgrounds"
        onChange={(e) => {
          setQ(e.target.value);
          setI(0);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setI(Math.min(hits.length - 1, i + 1));
          }
          if (e.key === 'ArrowUp') {
            e.preventDefault();
            setI(Math.max(0, i - 1));
          }
          if (e.key === 'Enter' && hits[i]) open(hits[i].url);
        }}
      />
      {!q.trim() && (
        <div className="p-4">
          <p className="mb-2 text-mute">Met a term in a tutorial? Look it up here.</p>
          <div className="flex flex-wrap gap-2">
            {TRY.map((t) => (
              <button key={t} className="btn" onClick={() => setQ(t)}>
                {t}
              </button>
            ))}
          </div>
        </div>
      )}
      {q.trim() && !hits.length && (
        <p className="p-4 text-mute">
          Nothing matches “{q}”. Try the HLSL name (frac, lerp) or the effect (smoke, shield).
        </p>
      )}
      <ul>
        {hits.map((h, j) => (
          <li key={h.url}>
            <a href={h.url} className={j === i ? 'is-on' : ''} onMouseEnter={() => setI(j)} onClick={onClose}>
              <b>{h.title}</b>
              <em>{h.kind}</em>
              <span>{h.snippet}</span>
            </a>
          </li>
        ))}
      </ul>
    </dialog>
  );
}
