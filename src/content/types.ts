export interface Choice {
  text: string;
  ok: boolean;
  why: string;
}
interface ExBase {
  id: string;
  title: string;
  level: 1 | 2 | 3;
  prompt: string;
  hints: string[];
  because: string;
}
export type Exercise =
  | (ExBase & { type: 'mcq'; choices: Choice[] })
  | (ExBase & { type: 'num'; answer: number; tol: number; unit: string; traps: { value: number; why: string }[] })
  | (ExBase & { type: 'fill'; template: string; blanks: string[][] })
  | (ExBase & { type: 'pick'; choices: (Choice & { f: string })[]; view: number[] })
  | (ExBase & {
      type: 'match';
      f: string;
      params: { k: string; min: number; max: number; step: number; v: number }[];
      target: Record<string, number>;
      view: number[];
    })
  | (ExBase & {
      type: 'place';
      draw: string[];
      start: [number, number];
      target: [number, number];
      tol: number;
      view: number[];
    })
  | (ExBase & { type: 'bug'; code: string[]; lang: 'hlsl' | 'csharp'; line: number; fix: string });
export interface Quiz {
  prompt: string;
  choices: Choice[];
}
export interface Formula {
  tex: string;
  vars: [string, string][];
}
export interface Snippet {
  text: string;
  code: string;
  lang: 'hlsl' | 'csharp';
  run: boolean;
}
export interface Lesson {
  id: string;
  title: string;
  path: number;
  minutes: number;
  topics: string[];
  prereqs: string[];
  demo: string;
  preset: Record<string, number>;
  what: string;
  why: string;
  intuition: string;
  math: string;
  formulas: Formula[];
  tries: string;
  application: { title: string; body: string };
  unity: Snippet;
  graph: { text: string; rows: string[] };
  hlsl: Snippet;
  mistakes: { wrong: string; fix: string }[];
  exercises: Exercise[];
  check: Quiz[];
}
export interface Path {
  n: number;
  slug: string;
  title: string;
  blurb: string;
  outcome: string;
  topics: string[];
}
