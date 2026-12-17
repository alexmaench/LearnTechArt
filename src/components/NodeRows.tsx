/** Draws Shader Graph chains. A row is "UV > Subtract(0.5) > Length > out: d"; `name:` marks a result reused by later rows. */
import { Fragment } from 'react';
export function NodeRows({ rows }: { rows: string[] }) {
  return (
    <div className="nodes">
      {rows.map((r, i) => (
        <div className="node-row" key={i}>
          {r.split(/\s+>\s+/).map((n, j) => {
            const out = n.match(/^out:\s*(.+)$/),
              m = n.match(/^([^(]+)(?:\((.*)\))?$/);
            return (
              <Fragment key={j}>
                {j > 0 && <i className="wire" aria-hidden />}
                {out ? (
                  <span className="node-out">{out[1]}</span>
                ) : (
                  <span className="node">
                    <b>{m?.[1].trim() ?? n}</b>
                    {m?.[2] && <small>{m[2]}</small>}
                  </span>
                )}
              </Fragment>
            );
          })}
        </div>
      ))}
    </div>
  );
}
