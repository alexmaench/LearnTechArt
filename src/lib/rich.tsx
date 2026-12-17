/** Markdown-lite renderer for lesson text: **bold**, `code`, $tex$, $$tex$$, [[lesson-id|label]], lists. */
import katex from 'katex';
import { Fragment, memo, type ReactNode } from 'react';
import { href } from './router';
import { lessonTitle } from '../content';

const cache = new Map<string, string>();
const tex = (s: string, block: boolean) => {
  const k = (block ? 'b' : 'i') + s;
  let v = cache.get(k);
  if (!v) cache.set(k, (v = katex.renderToString(s, { displayMode: block, throwOnError: false, strict: 'ignore' })));
  return v;
};
export const Tex = memo(({ children, block = false }: { children: string; block?: boolean }) =>
  block ? (
    <div className="tex-block" dangerouslySetInnerHTML={{ __html: tex(children, true) }} />
  ) : (
    <span dangerouslySetInnerHTML={{ __html: tex(children, false) }} />
  ),
);

const TOKEN = /(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$|`[^`]+`|\*\*[^*]+\*\*|\[\[[^\]]+\]\])/g;
export function Inline({ children }: { children: string }): ReactNode {
  return children.split(TOKEN).map((s, i) => {
    if (s.startsWith('$$'))
      return (
        <Tex key={i} block>
          {s.slice(2, -2).trim()}
        </Tex>
      );
    if (s.startsWith('$') && s.length > 2) return <Tex key={i}>{s.slice(1, -1)}</Tex>;
    if (s.startsWith('`') && s.length > 2) return <code key={i}>{s.slice(1, -1)}</code>;
    if (s.startsWith('**') && s.length > 4)
      return (
        <strong key={i}>
          <Inline>{s.slice(2, -2)}</Inline>
        </strong>
      );
    if (s.startsWith('[[')) {
      const [id, label] = s.slice(2, -2).split('|');
      return (
        <a key={i} href={href('lesson', id)}>
          {label ?? lessonTitle(id)}
        </a>
      );
    }
    return <Fragment key={i}>{s}</Fragment>;
  });
}
export const Rich = memo(({ children, className = '' }: { children: string; className?: string }) => (
  <div className={'prose ' + className}>
    {children
      .trim()
      .split(/\n\s*\n/)
      .map((b, i) => {
        if (/^\s*- /.test(b))
          return (
            <ul key={i}>
              {b.split(/\n(?=\s*- )/).map((l, j) => (
                <li key={j}>
                  <Inline>{l.replace(/^\s*- /, '')}</Inline>
                </li>
              ))}
            </ul>
          );
        if (/^\s*\d+\. /.test(b))
          return (
            <ol key={i}>
              {b.split(/\n(?=\s*\d+\. )/).map((l, j) => (
                <li key={j}>
                  <Inline>{l.replace(/^\s*\d+\. /, '')}</Inline>
                </li>
              ))}
            </ol>
          );
        if (b.startsWith('$$')) return <Inline key={i}>{b}</Inline>;
        return (
          <p key={i}>
            <Inline>{b}</Inline>
          </p>
        );
      })}
  </div>
));
