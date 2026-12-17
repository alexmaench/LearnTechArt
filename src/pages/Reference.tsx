import { useEffect, useState } from 'react';
import { MiniPlot } from '../components/MiniPlot';
import { lessonTitle } from '../content';
import { REFERENCE } from '../content/reference';
import { C } from '../engine/palette';
import { compile } from '../lib/expr';
import { href } from '../lib/router';
import { Inline } from '../lib/rich';
export function Reference({ focus }: { focus: string }) {
  const [q, setQ] = useState(''),
    rows = REFERENCE.filter((r) => (r.name + r.aka + r.node + r.what).toLowerCase().includes(q.trim().toLowerCase()));
  useEffect(() => {
    document.getElementById('r-' + focus)?.scrollIntoView({ block: 'center' });
  }, [focus]);
  return (
    <div className="page page-wide">
      <h1>Function reference</h1>
      <p className="mt-2 max-w-[65ch] text-lg text-mute">
        The functions you keep meeting in shaders: what each returns, what it looks like, and the lesson behind it.
      </p>
      <label className="mt-5 block max-w-md">
        Filter
        <input
          id="ref-filter"
          className="field"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="frac, Remap, derivative"
        />
      </label>
      {!rows.length && <p className="mt-6 text-mute">No function matches “{q}”.</p>}
      <div className="refs">
        {rows.map((r) => (
          <article key={r.id} id={'r-' + r.id} className={focus === r.id ? 'is-focus' : ''}>
            {r.plot ? (
              <MiniPlot
                view={r.view!}
                dep={r.id}
                className="h-28"
                label={`Graph of ${r.name}`}
                draw={(g) => {
                  g.axes({ labels: false });
                  const fs = [r.plot!].flat().map((s) => compile(s));
                  fs.forEach((f, i) => g.fn((x) => f({ x, t: 0 }), i ? C.b : C.a, 2.5, [], r.view![0], r.view![1]));
                }}
              />
            ) : (
              <div className="ref-tex">
                <Inline>{`$${r.tex}$`}</Inline>
              </div>
            )}
            <div className="p-4">
              <h3>
                <code>{r.name}</code>
              </h3>
              <p className="mt-1">
                <Inline>{r.what}</Inline>
              </p>
              <p className="mt-2 text-mute">Shader Graph: {r.node}</p>
              <a className="link mt-2 inline-block" href={href('lesson', r.lesson)}>
                {lessonTitle(r.lesson)}
              </a>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
