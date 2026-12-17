import { CurriculumMap } from '../components/CurriculumMap';
import { LESSONS, lessonTitle, PATHS } from '../content';
import { useProgress } from '../lib/progress';
import { href } from '../lib/router';
import { Inline } from '../lib/rich';
import { useStore } from '../lib/store';

export function Dashboard() {
  const pr = useProgress(),
    marks = useStore((s) => s.bookmarks),
    n = pr.next,
    started = n && pr.lessons[n.id]?.visited;
  const missing = n?.prereqs.filter((q) => !pr.done(q)) ?? [];
  return (
    <div className="page page-wide">
      <section className="dash-top">
        <div>
          {n ? (
            <>
              <h1>{n.title}</h1>
              <p className="mt-3 max-w-[60ch] text-lg leading-relaxed text-mute">
                <Inline>{n.what.split('\n\n')[0]}</Inline>
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <a className="btn btn-main btn-big" href={href('lesson', n.id)}>
                  {started ? 'Continue this lesson' : 'Start this lesson'}
                </a>
                <span className="text-mute">
                  {n.minutes} min, {PATHS[n.path - 1].title.toLowerCase()}
                </span>
              </div>
              {missing.length > 0 && (
                <p className="mt-3 text-mute">
                  Builds on{' '}
                  {missing.map((m, i) => (
                    <span key={m}>
                      {i > 0 && ', '}
                      <a className="link" href={href('lesson', m)}>
                        {lessonTitle(m)}
                      </a>
                    </span>
                  ))}
                  .
                </p>
              )}
            </>
          ) : (
            <>
              <h1>You finished the course</h1>
              <p className="mt-3 text-lg text-mute">Every lesson is complete. Keep building in the lab.</p>
              <a className="btn btn-main btn-big mt-5" href="#lab">
                Open the VFX Lab
              </a>
            </>
          )}
        </div>
        <dl className="stats">
          <div>
            <dt>Lessons complete</dt>
            <dd>
              {pr.doneCount}
              <small> / {LESSONS.length}</small>
            </dd>
          </div>
          <div>
            <dt>Exercises solved</dt>
            <dd>
              {pr.solved}
              <small> / {pr.exerciseCount}</small>
            </dd>
          </div>
          <div>
            <dt>Course progress</dt>
            <dd>
              {Math.round(pr.total * 100)}
              <small>%</small>
            </dd>
          </div>
        </dl>
      </section>
      <section className="mt-9">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
          <h2>Curriculum map</h2>
          <p className="text-mute">Wires are prerequisites. Point at a lesson to trace what it needs.</p>
        </div>
        <CurriculumMap />
      </section>
      <section className="mt-10 grid gap-8 md:grid-cols-2">
        <div>
          <h2>Come back to</h2>
          {pr.review.length ? (
            <ul className="plain-list">
              {pr.review.slice(0, 6).map(({ lesson, ex }) => (
                <li key={lesson.id + ex.id}>
                  <a href={href('lesson', lesson.id)}>
                    <b>{ex.title}</b>
                    <span>{lesson.title}</span>
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-mute">Exercises you tried but have not solved yet collect here.</p>
          )}
        </div>
        <div>
          <h2>Bookmarks</h2>
          {marks.length ? (
            <ul className="plain-list">
              {marks.map((m) => (
                <li key={m}>
                  <a href={href('lesson', m)}>
                    <b>{lessonTitle(m)}</b>
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-mute">Bookmark a lesson to keep it one click away.</p>
          )}
        </div>
      </section>
    </div>
  );
}
