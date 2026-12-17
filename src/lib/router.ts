/** Hash router using plain `#name` anchors, so it works from file://, any static host or a sandboxed frame. */
import { useSyncExternalStore } from 'react';

export type Route = { page: string; id: string };
const PAGES = ['lesson', 'path', 'lab', 'play', 'reference'];

function parse(): Route {
  const h = decodeURIComponent(location.hash.slice(1));
  if (!h) return { page: 'dashboard', id: '' };
  const p = PAGES.find((x) => h === x || h.startsWith(x + '-'));
  return p ? { page: p, id: h.slice(p.length + 1) } : { page: h, id: '' };
}
let current = parse();
let key = location.hash;
export function useRoute(): Route {
  return useSyncExternalStore(
    (cb) => {
      addEventListener('hashchange', cb);
      return () => removeEventListener('hashchange', cb);
    },
    () => {
      if (location.hash !== key) {
        key = location.hash;
        current = parse();
      }
      return current;
    },
  );
}
export const href = (page: string, id = '') => `#${page}${id ? '-' + id : ''}`;
export const go = (page: string, id = '') => {
  location.hash = href(page, id);
};
