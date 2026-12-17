import { useEffect, useState, type ReactNode } from 'react';
import { CodeBlock } from '../components/CodeBlock';
import { ExerciseCard } from '../components/exercises/ExerciseCard';
import { KnowledgeCheck } from '../components/exercises/KnowledgeCheck';
import { NodeRows } from '../components/NodeRows';
import { Port } from '../components/Sidebar';
import { BY_ID, LESSONS, lessonTitle, PATHS } from '../content';
import type { Lesson } from '../content/types';
import { DEMOS } from '../demos';
import { DemoView } from '../engine/DemoView';
import { useProgress } from '../lib/progress';
import { href } from '../lib/router';
import { Inline, Rich, Tex } from '../lib/rich';
import { useStore } from '../lib/store';

const TOC: [string, string][] = [
  ['what', 'What it is'],
  ['why', 'Why you need it'],
  ['intuition', 'The intuition'],
  ['math', 'The maths'],
  ['formula', 'Formulas and symbols'],
  ['try', 'Interactive figure'],
  ['production', 'In a real effect'],
  ['unity', 'In Unity'],
  ['graph', 'In Shader Graph'],
  ['hlsl', 'In HLSL'],
  ['mistakes', 'Common mistakes'],
  ['exercises', 'Exercises'],
  ['check', 'Knowledge check'],
  ['notes', 'Your notes'],
];
const Sec = ({ id, title, children, wide }: { id: string; title?: string; children: ReactNode; wide?: boolean }) => (
  <section id={'s-' + id} className={'sec ' + (wide ? 'sec-wide' : '')}>
    <h2>{title ?? TOC.find((t) => t[0] === id)![1]}</h2>
    {children}
  </section>
);

export function LessonPage({ id }: { id: string }) {
  const l = BY_ID.get(id);
  if (!l)
    return (
      <div className="page">
        <h1>No lesson at this address</h1>
        <p className="mt-3 text-mute">
          “{id}” may have been renamed. Search for the topic, or pick it from the curriculum.
        </p>
        <a className="btn btn-main mt-5" href="#curriculum">
          Open the curriculum
        </a>
      </div>
    );
  return <Body l={l} />;
}
function Body({ l }: { l: Lesson }) {
  const pr = useProgress(),
    st = useStore(),
    demo = DEMOS.get(l.demo)!,
    path = PATHS[l.path - 1],
    f = pr.fraction(l),
    done = pr.done(l.id);
  const i = LESSONS.indexOf(l),
    prev = LESSONS[i - 1],
    next = LESSONS[i + 1],
    marked = st.bookmarks.includes(l.id),
    unlocks = LESSONS.filter((q) => q.prereqs.includes(l.id));
  useEffect(() => {
    st.visit(l.id);
  }, [l.id]); // eslint-disable-line
  const full =
    l.exercises.every((e) => pr.lessons[l.id]?.solved.includes(e.id)) && (pr.lessons[l.id]?.check ?? 0) >= 0.75;
  useEffect(() => {
    if (full && !done) st.setDone(l.id, true);
  }, [full]); // eslint-disable-line
  return (
    <article className="lesson">
      <header className="lesson-head">
        <p className="text-mute">
          <a className="link" href={href('path', path.slug)}>
            {path.title}
          </a>
        </p>
        <h1>{l.title}</h1>
        <p className="mt-2 text-mute">
          {l.minutes} min. Covers {l.topics.join(', ').toLowerCase()}.
        </p>
        {l.prereqs.length > 0 && (
          <div className="prereqs">
            <span className="text-mute">Builds on</span>
            {l.prereqs.map((q) => (
              <a key={q} href={href('lesson', q)} className="chip">
                <Port s={pr.status(BY_ID.get(q)!)} />
                {lessonTitle(q)}
              </a>
            ))}
          </div>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <button className="btn" aria-pressed={marked} onClick={() => st.bookmark(l.id)}>
            {marked ? 'Remove bookmark' : 'Bookmark'}
          </button>
          <button className="btn" aria-pressed={done} onClick={() => st.setDone(l.id, !done)}>
            {done ? 'Mark as not complete' : 'Mark as complete'}
          </button>
        </div>
      </header>
      <Rail l={l} f={f} done={done} />
      <div className="lesson-body">
        <Sec id="what">
          <Rich>{l.what}</Rich>
        </Sec>
        <Sec id="why">
          <Rich>{l.why}</Rich>
        </Sec>
        <Sec id="intuition">
          <Rich>{l.intuition}</Rich>
        </Sec>
        <Sec id="math">
          <Rich>{l.math}</Rich>
        </Sec>
        <Sec id="formula">
          {l.formulas.map((m, k) => (
            <div className="formula" key={k}>
              <Tex block>{m.tex}</Tex>
              <dl>
                {m.vars.map(([s, d]) => (
                  <div key={s}>
                    <dt>
                      <Inline>{s}</Inline>
                    </dt>
                    <dd>
                      <Inline>{d}</Inline>
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </Sec>
        <Sec id="try" wide>
          <DemoView key={l.id} demo={demo} preset={l.preset} />
          <div className="tries">
            <h3>Things to try</h3>
            <Rich>{l.tries}</Rich>
          </div>
        </Sec>
        <Sec id="production" title={l.application.title}>
          <Rich>{l.application.body}</Rich>
        </Sec>
        <Sec id="unity">
          <Rich>{l.unity.text}</Rich>
          {l.unity.code && <CodeBlock code={l.unity.code} lang={l.unity.lang} />}
        </Sec>
        <Sec id="graph">
          <Rich>{l.graph.text}</Rich>
          {l.graph.rows.length > 0 && <NodeRows rows={l.graph.rows} />}
        </Sec>
        <Sec id="hlsl">
          <Rich>{l.hlsl.text}</Rich>
          {l.hlsl.code && (
            <CodeBlock code={l.hlsl.code} lang={l.hlsl.lang} sandbox={l.hlsl.run ? l.hlsl.code : undefined} />
          )}
        </Sec>
        <Sec id="mistakes">
          <dl className="mistakes">
            {l.mistakes.map((m) => (
              <div key={m.wrong}>
                <dt>
                  <Inline>{m.wrong}</Inline>
                </dt>
                <dd>
                  <Inline>{m.fix}</Inline>
                </dd>
              </div>
            ))}
          </dl>
        </Sec>
        <Sec id="exercises">
          {l.exercises.map((e) => (
            <ExerciseCard key={e.id} ex={e} lesson={l.id} />
          ))}
        </Sec>
        <Sec id="check">
          <KnowledgeCheck quiz={l.check} lesson={l.id} />
        </Sec>
        <Sec id="notes">
          <Note id={l.id} />
        </Sec>
        <footer className="lesson-foot">
          {done && (
            <p className="mb-4 text-lg">
              Lesson complete.
              {unlocks.length > 0 && (
                <>
                  {' '}
                  It leads into{' '}
                  {unlocks.slice(0, 3).map((u, k) => (
                    <span key={u.id}>
                      {k > 0 && ', '}
                      <a className="link" href={href('lesson', u.id)}>
                        {u.title}
                      </a>
                    </span>
                  ))}
                  .
                </>
              )}
            </p>
          )}
          <div className="flex flex-wrap justify-between gap-3">
            {prev ? (
              <a className="btn" href={href('lesson', prev.id)}>
                Previous: {prev.title}
              </a>
            ) : (
              <span />
            )}
            {next && (
              <a className="btn btn-main" href={href('lesson', next.id)}>
                Next: {next.title}
              </a>
            )}
          </div>
        </footer>
      </div>
    </article>
  );
}
function Rail({ l, f, done }: { l: Lesson; f: number; done: boolean }) {
  const [at, setAt] = useState('what');
  useEffect(() => {
    const on = () => {
      let cur = 'what';
      for (const [k] of TOC) {
        const e = document.getElementById('s-' + k);
        if (e && e.getBoundingClientRect().top < 160) cur = k;
      }
      setAt(cur);
    };
    addEventListener('scroll', on, { passive: true });
    return () => removeEventListener('scroll', on);
  }, [l.id]);
  return (
    <aside className="rail" aria-label="On this page">
      <p className="mb-1 flex justify-between">
        <span>{done ? 'Complete' : 'Progress'}</span>
        <span>{Math.round(f * 100)}%</span>
      </p>
      <i className="bar">
        <b style={{ width: f * 100 + '%' }} />
      </i>
      <ul>
        {TOC.map(([k, t]) => (
          <li key={k}>
            <button
              aria-current={at === k ? 'true' : undefined}
              onClick={() =>
                document.getElementById('s-' + k)?.scrollIntoView({
                  behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
                })
              }
            >
              {t}
            </button>
          </li>
        ))}
      </ul>
    </aside>
  );
}
export function Note({ id }: { id: string }) {
  const v = useStore((s) => s.notes[id] ?? ''),
    set = useStore((s) => s.note);
  return (
    <textarea
      id={'note-' + id}
      className="note"
      value={v}
      rows={5}
      placeholder="Write it in your own words: what clicked, and where you will use it. Saved as you type."
      aria-label={'Notes for ' + lessonTitle(id)}
      onChange={(e) => set(id, e.target.value)}
    />
  );
}
