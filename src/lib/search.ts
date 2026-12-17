import { LESSONS } from '../content';
import { REFERENCE } from '../content/reference';
import { DEMO_GROUPS } from '../demos';
import { href } from './router';

export interface Hit {
  title: string;
  kind: string;
  url: string;
  snippet: string;
  score: number;
}
interface Doc {
  title: string;
  kind: string;
  url: string;
  fields: [string, number][];
  body: string;
}
const strip = (s: string) =>
  s
    .replace(/\[\[[^|\]]*\|?([^\]]*)\]\]/g, '$1')
    .replace(/[$*`\\{}]/g, ' ')
    .replace(/\s+/g, ' ');
let docs: Doc[] | null = null;
const index = () =>
  (docs ??= [
    ...LESSONS.map((l): Doc => {
      const body = strip(
        [
          l.what,
          l.why,
          l.intuition,
          l.math,
          l.application.title,
          l.application.body,
          l.tries,
          ...l.mistakes.map((m) => m.wrong + ' ' + m.fix),
        ].join(' '),
      );
      return {
        title: l.title,
        kind: 'Lesson',
        url: href('lesson', l.id),
        body,
        fields: [
          [l.title, 12],
          [l.topics.join(' '), 10],
          [l.hlsl.code + l.unity.code + l.graph.rows.join(' '), 2],
          [body, 1],
        ],
      };
    }),
    ...REFERENCE.map((r): Doc => ({
      title: r.name,
      kind: 'Function',
      url: href('reference', r.id),
      body: r.what,
      fields: [
        [r.name + ' ' + r.aka, 14],
        [r.node, 5],
        [r.what, 2],
      ],
    })),
    ...Object.values(DEMO_GROUPS)
      .flat()
      .map((d): Doc => ({
        title: d.title,
        kind: 'Playground',
        url: href('play', d.id),
        body: d.hint,
        fields: [
          [d.title, 6],
          [d.hint, 1],
        ],
      })),
  ]);
export function search(q: string): Hit[] {
  const terms = q
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  if (!terms.length) return [];
  return index()
    .map((d) => {
      let score = 0;
      for (const t of terms) {
        let best = 0;
        for (const [f, w] of d.fields) {
          const s = f
              .toLowerCase()
              .normalize('NFD')
              .replace(/[\u0300-\u036f]/g, ''),
            i = s.indexOf(t);
          if (i < 0) continue;
          const start = i === 0 || /[^a-z0-9]/.test(s[i - 1]),
            whole = start && !/[a-z0-9]/.test(s[i + t.length] ?? ' ');
          best = Math.max(best, w * (whole ? 2 : start ? 1.2 : 0.5));
        }
        if (!best) return null;
        score += best;
      }
      const i = d.body.toLowerCase().indexOf(terms[0]),
        a = Math.max(0, i - 50);
      return {
        title: d.title,
        kind: d.kind,
        url: d.url,
        score,
        snippet: (a > 0 ? '…' : '') + d.body.slice(a, a + 130).trim() + '…',
      };
    })
    .filter((h): h is Hit => !!h)
    .sort((a, b) => b.score - a.score)
    .slice(0, 14);
}
