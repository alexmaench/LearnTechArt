/** Learning progress. Lives in localStorage, degrades to in-memory when storage is blocked. */
import { create } from 'zustand';
import { persist, createJSONStorage, type StateStorage } from 'zustand/middleware';

const memory = new Map<string, string>();
export let storageWorks = true;
const safeStorage: StateStorage = {
  getItem: (k) => {
    try {
      return localStorage.getItem(k);
    } catch {
      storageWorks = false;
      return memory.get(k) ?? null;
    }
  },
  setItem: (k, v) => {
    memory.set(k, v);
    try {
      localStorage.setItem(k, v);
    } catch {
      storageWorks = false;
    }
  },
  removeItem: (k) => {
    memory.delete(k);
    try {
      localStorage.removeItem(k);
    } catch {
      storageWorks = false;
    }
  },
};

export interface LessonRecord {
  visited?: number; // timestamp of last visit
  solved: string[]; // exercise ids answered correctly
  attempts: Record<string, number>;
  check?: number; // best knowledge-check score, 0..1
  done?: number; // timestamp of completion
}
interface Data {
  lessons: Record<string, LessonRecord>;
  bookmarks: string[];
  notes: Record<string, string>;
  sketches: { name: string; code: string }[];
}
interface Store extends Data {
  visit(id: string): void;
  attempt(id: string, ex: string, ok: boolean): void;
  check(id: string, score: number): void;
  setDone(id: string, done: boolean): void;
  bookmark(id: string): void;
  note(id: string, text: string): void;
  saveSketch(name: string, code: string): void;
  deleteSketch(name: string): void;
  load(d: Data): void;
  reset(): void;
}
const empty: Data = { lessons: {}, bookmarks: [], notes: {}, sketches: [] };
export const blank: LessonRecord = { solved: [], attempts: {} };
export const PASS = 0.75;

export const useStore = create<Store>()(
  persist(
    (set) => {
      const edit = (id: string, f: (r: LessonRecord) => LessonRecord) =>
        set((s) => ({ lessons: { ...s.lessons, [id]: f(s.lessons[id] ?? blank) } }));
      return {
        ...empty,
        visit: (id) => edit(id, (r) => ({ ...r, visited: Date.now() })),
        attempt: (id, ex, ok) =>
          edit(id, (r) => ({
            ...r,
            attempts: { ...r.attempts, [ex]: (r.attempts[ex] ?? 0) + 1 },
            solved: ok && !r.solved.includes(ex) ? [...r.solved, ex] : r.solved,
          })),
        check: (id, score) => edit(id, (r) => ({ ...r, check: Math.max(r.check ?? 0, score) })),
        setDone: (id, done) => edit(id, (r) => ({ ...r, done: done ? (r.done ?? Date.now()) : undefined })),
        bookmark: (id) =>
          set((s) => ({
            bookmarks: s.bookmarks.includes(id) ? s.bookmarks.filter((b) => b !== id) : [...s.bookmarks, id],
          })),
        note: (id, text) =>
          set((s) => {
            const notes = { ...s.notes };
            if (text.trim()) notes[id] = text;
            else delete notes[id];
            return { notes };
          }),
        saveSketch: (name, code) =>
          set((s) => ({ sketches: [...s.sketches.filter((k) => k.name !== name), { name, code }] })),
        deleteSketch: (name) => set((s) => ({ sketches: s.sketches.filter((k) => k.name !== name) })),
        load: (d) => set({ ...empty, ...d }),
        reset: () => set({ ...empty }),
      };
    },
    {
      name: 'vfx-math-v1',
      storage: createJSONStorage(() => safeStorage),
      partialize: ({ lessons, bookmarks, notes, sketches }) => ({ lessons, bookmarks, notes, sketches }),
    },
  ),
);

export const exportData = () => {
  const { lessons, bookmarks, notes, sketches } = useStore.getState();
  return JSON.stringify({ app: 'vfx-math', version: 1, lessons, bookmarks, notes, sketches }, null, 1);
};
/** Validates shape before replacing anything, so a bad paste can never corrupt progress. */
export function importData(text: string) {
  let d: any;
  try {
    d = JSON.parse(text);
  } catch {
    throw new Error('That text is not valid JSON. Paste the whole backup, from { to }.');
  }
  const obj = (x: unknown) => typeof x === 'object' && x !== null && !Array.isArray(x);
  if (d?.app !== 'vfx-math' || !obj(d.lessons)) throw new Error('That JSON is not a Math for VFX backup.');
  const lessons: Data['lessons'] = {};
  for (const [k, r] of Object.entries<any>(d.lessons)) {
    if (!obj(r)) continue;
    lessons[k] = {
      ...(Number.isFinite(r.visited) && { visited: r.visited }),
      ...(Number.isFinite(r.done) && { done: r.done }),
      ...(Number.isFinite(r.check) && { check: r.check }),
      solved: Array.isArray(r.solved) ? r.solved.filter((x: unknown) => typeof x === 'string') : [],
      attempts: obj(r.attempts) ? r.attempts : {},
    };
  }
  useStore.getState().load({
    lessons,
    bookmarks: Array.isArray(d.bookmarks) ? d.bookmarks.filter((x: unknown) => typeof x === 'string') : [],
    notes: obj(d.notes)
      ? (Object.fromEntries(Object.entries(d.notes).filter(([, v]) => typeof v === 'string')) as Record<string, string>)
      : {},
    sketches: Array.isArray(d.sketches)
      ? d.sketches.filter((k: any) => typeof k?.name === 'string' && typeof k?.code === 'string')
      : [],
  });
}
