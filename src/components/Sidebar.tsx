import { useEffect, useState } from 'react';
import { BY_ID, lessonsIn, PATHS } from '../content';
import { href, type Route } from '../lib/router';
import { useProgress } from '../lib/progress';
const NAV = [
  ['dashboard', 'Dashboard'],
  ['curriculum', 'Curriculum'],
  ['lab', 'VFX Lab'],
  ['play', 'Playgrounds'],
  ['reference', 'Function reference'],
  ['notebook', 'Notebook'],
];

export function Sidebar({ route, open, onSearch }: { route: Route; open: boolean; onSearch: () => void }) {
  const pr = useProgress(),
    here = route.page === 'lesson' ? BY_ID.get(route.id)?.path : undefined,
    [exp, setExp] = useState(here ?? pr.next?.path ?? 1);
  useEffect(() => {
    if (here) setExp(here);
  }, [here]);
  return (
    <nav className={'sidebar ' + (open ? 'is-open' : '')} aria-label="Main">
      <a href="#dashboard" className="brand">
        Math for VFX
      </a>
      <button className="search-btn" onClick={onSearch}>
        <span>Search lessons</span>
        <kbd>Ctrl K</kbd>
      </button>
      <ul className="nav">
        {NAV.map(([p, l]) => (
          <li key={p}>
            <a
              href={href(p)}
              aria-current={route.page === p || (p === 'curriculum' && route.page === 'path') ? 'page' : undefined}
            >
              {l}
            </a>
          </li>
        ))}
      </ul>
      <ul className="tree">
        {PATHS.map((p) => {
          const ls = lessonsIn(p.n),
            f = pr.of(ls),
            on = exp === p.n;
          return (
            <li key={p.n}>
              <button aria-expanded={on} onClick={() => setExp(on ? 0 : p.n)}>
                <span>{p.title}</span>
                <i className="mini-bar" aria-label={`${Math.round(f * 100)}% complete`}>
                  <b style={{ width: f * 100 + '%' }} />
                </i>
              </button>
              {on && (
                <ul>
                  {ls.map((l) => (
                    <li key={l.id}>
                      <a
                        href={href('lesson', l.id)}
                        aria-current={route.id === l.id && route.page === 'lesson' ? 'page' : undefined}
                      >
                        <Port s={pr.status(l)} />
                        {l.title}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
/** Node-graph port as status: filled when done, half when started, ring when ready, dim when prerequisites are open. */
export const Port = ({ s }: { s: string }) => (
  <i
    className={'port port-' + s}
    role="img"
    aria-label={{ done: 'Complete', started: 'In progress', ready: 'Ready to start', waiting: 'Prerequisites open' }[s]}
  />
);
