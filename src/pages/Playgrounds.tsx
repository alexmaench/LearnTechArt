import { Grapher } from '../components/Grapher';
import { LESSONS } from '../content';
import { DEMO_GROUPS, DEMOS } from '../demos';
import { DemoView } from '../engine/DemoView';
import { href } from '../lib/router';
export function Playgrounds({ id }: { id: string }) {
  const demo = DEMOS.get(id),
    uses = LESSONS.filter((l) => l.demo === id);
  return (
    <div className="page page-wide">
      <h1>Playgrounds</h1>
      <p className="mt-2 max-w-[65ch] text-lg text-mute">
        Every interactive figure in the course, without the lesson around it.
      </p>
      <div className="play">
        <nav aria-label="Playgrounds">
          <a href={href('play')} aria-current={!demo ? 'page' : undefined}>
            Function grapher
          </a>
          {Object.entries(DEMO_GROUPS).map(([g, ds]) => (
            <div key={g}>
              <h3>{g}</h3>
              {ds.map((d) => (
                <a key={d.id} href={href('play', d.id)} aria-current={d.id === id ? 'page' : undefined}>
                  {d.title}
                </a>
              ))}
            </div>
          ))}
        </nav>
        <section>
          <h2 className="mb-3">{demo ? demo.title : 'Function grapher'}</h2>
          {demo ? <DemoView key={id} demo={demo} wide /> : <Grapher />}
          {uses.length > 0 && (
            <p className="mt-4 text-mute">
              Explained in{' '}
              {uses.map((l, i) => (
                <span key={l.id}>
                  {i > 0 && ', '}
                  <a className="link" href={href('lesson', l.id)}>
                    {l.title}
                  </a>
                </span>
              ))}
              .
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
