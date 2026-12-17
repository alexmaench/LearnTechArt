import { useState } from 'react';
import { CopyButton } from '../components/CodeBlock';
import { BY_ID, lessonTitle } from '../content';
import { href } from '../lib/router';
import { exportData, importData, storageWorks, useStore } from '../lib/store';
import { Note } from './LessonPage';
export function Notebook() {
  const s = useStore(),
    [paste, setPaste] = useState(''),
    [msg, setMsg] = useState(''),
    [sure, setSure] = useState(false),
    ids = Object.keys(s.notes).filter((i) => BY_ID.has(i));
  return (
    <div className="page">
      <h1>Notebook</h1>
      {!storageWorks && (
        <p className="verdict verdict-no mt-4">
          This browser is blocking local storage, so progress lasts only until you close the tab. Copy a backup below
          before leaving.
        </p>
      )}
      <section className="mt-8">
        <h2>Notes</h2>
        {ids.length ? (
          ids.map((i) => (
            <div key={i} className="mt-5">
              <h3 className="mb-2">
                <a className="link" href={href('lesson', i)}>
                  {lessonTitle(i)}
                </a>
              </h3>
              <Note id={i} />
            </div>
          ))
        ) : (
          <p className="mt-2 text-mute">
            No notes yet. Every lesson ends with a notes field, and what you write there is gathered here.
          </p>
        )}
      </section>
      <section className="mt-10">
        <h2>Bookmarks</h2>
        {s.bookmarks.length ? (
          <ul className="plain-list">
            {s.bookmarks.map((b) => (
              <li key={b} className="flex items-center gap-2">
                <a className="grow" href={href('lesson', b)}>
                  <b>{lessonTitle(b)}</b>
                </a>
                <button className="btn btn-quiet" onClick={() => s.bookmark(b)}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-mute">Bookmarked lessons appear here.</p>
        )}
      </section>
      <section className="mt-10">
        <h2>Back up or move your progress</h2>
        <p className="mt-2 max-w-[65ch] text-mute">
          Progress, notes and sketches live in this browser only. Copy the backup to keep it safe or carry it to another
          device.
        </p>
        <div className="mt-4">
          <CopyButton text={exportData()} label="Copy backup" />
        </div>
        <label className="mt-5 block">
          Restore from a backup
          <textarea
            id="restore"
            className="note mt-2"
            rows={4}
            value={paste}
            onChange={(e) => {
              setPaste(e.target.value);
              setMsg('');
            }}
            placeholder="Paste the backup text"
          />
        </label>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <button
            className="btn btn-main"
            disabled={!paste.trim()}
            onClick={() => {
              try {
                importData(paste);
                setPaste('');
                setMsg('Progress restored.');
              } catch (e) {
                setMsg((e as Error).message);
              }
            }}
          >
            Replace my progress with this
          </button>
          <span aria-live="polite">{msg}</span>
        </div>
        <div className="mt-8">
          {sure ? (
            <div className="flex flex-wrap items-center gap-3">
              <span>Erase all progress, notes and sketches in this browser?</span>
              <button
                className="btn btn-danger"
                onClick={() => {
                  s.reset();
                  setSure(false);
                  setMsg('Everything was erased.');
                }}
              >
                Erase everything
              </button>
              <button className="btn" onClick={() => setSure(false)}>
                Keep it
              </button>
            </div>
          ) : (
            <button className="btn" onClick={() => setSure(true)}>
              Erase everything…
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
