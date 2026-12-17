import { useEffect } from 'react';
import { Port } from '../components/Sidebar';
import { LESSONS, lessonsIn, lessonTitle, PATHS, TOPIC_LESSONS } from '../content';
import { useProgress } from '../lib/progress';
import { href } from '../lib/router';

export function Curriculum({ focus }: { focus: string }) {
  const pr = useProgress();
  useEffect(() => {
    document.getElementById('p-' + focus)?.scrollIntoView();
  }, [focus]);
  const mins = LESSONS.reduce((s, l) => s + l.minutes, 0);
  return (
    <div className="page">
      <h1>Curriculum</h1>
      <p className="mt-3 max-w-[65ch] text-lg text-mute">
        {PATHS.length} paths, {LESSONS.length} lessons, about {Math.round(mins / 60)} hours including exercises. Follow
        them in order, or jump in anywhere: each lesson lists what it builds on.
      </p>
      <nav className="scroll-row mt-5" aria-label="Paths">
        {PATHS.map((p) => (
          <a key={p.n} className="btn" href={href('path', p.slug)}>
            {p.title}
          </a>
        ))}
      </nav>
      {PATHS.map((p) => {
        const ls = lessonsIn(p.n),
          f = pr.of(ls);
        return (
          <section key={p.n} id={'p-' + p.slug} className="path">
            <div className="path-head">
              <h2>{p.title}</h2>
              <span className="text-mute">{Math.round(f * 100)}% complete</span>
            </div>
            <i className="bar">
              <b style={{ width: f * 100 + '%' }} />
            </i>
            <p className="mt-3 max-w-[65ch] text-mute">
              {p.blurb} <span className="text-ink">{p.outcome}</span>
            </p>
            <ol className="lessons">
              {ls.map((l) => {
                const open = l.prereqs.filter((q) => !pr.done(q));
                return (
                  <li key={l.id}>
                    <a href={href('lesson', l.id)}>
                      <Port s={pr.status(l)} />
                      <b>{l.title}</b>
                      <span>{l.topics.join(', ')}</span>
                      <em>{l.minutes} min</em>
                    </a>
                    {open.length > 0 && !pr.done(l.id) && <p>After {open.map(lessonTitle).join(', ')}</p>}
                  </li>
                );
              })}
            </ol>
            <details className="topics">
              <summary>All {p.topics.length} syllabus topics and where they are taught</summary>
              <ul>
                {p.topics.map((t) => (
                  <li key={t}>
                    <span>{t}</span>
                    {(TOPIC_LESSONS.get(t) ?? []).map((l) => (
                      <a className="link" key={l.id} href={href('lesson', l.id)}>
                        {l.title}
                      </a>
                    ))}
                  </li>
                ))}
              </ul>
            </details>
          </section>
        );
      })}
    </div>
  );
}
