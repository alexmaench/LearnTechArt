/** Guards the course itself: every lesson complete, every formula typesets, every answer reachable. */
import katex from 'katex';
import { describe, expect, it } from 'vitest';
import { BY_ID, LESSONS, PATHS, TOPIC_LESSONS } from './index';
import { REFERENCE } from './reference';
import { DEMOS } from '../demos';
import { defaults, handleDefaults } from '../engine/types';
import { compile } from '../lib/expr';

const tex = (s: string) => [...s.matchAll(/\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g)].map((m) => m[1] ?? m[2]);
const typeset = (s: string) => katex.renderToString(s, { throwOnError: true, strict: 'ignore' });

describe('curriculum', () => {
  it('has unique ids', () => expect(BY_ID.size).toBe(LESSONS.length));
  it('teaches every syllabus topic', () =>
    expect(PATHS.flatMap((p) => p.topics).filter((t) => !TOPIC_LESSONS.has(t))).toEqual([]));
  it('lists no topic outside the syllabus', () => {
    const all = new Set(PATHS.flatMap((p) => p.topics));
    expect([...TOPIC_LESSONS.keys()].filter((t) => !all.has(t))).toEqual([]);
  });
  it('references link to real lessons', () =>
    expect(REFERENCE.filter((r) => !BY_ID.has(r.lesson)).map((r) => r.id)).toEqual([]));
  it('reference plots compile', () => REFERENCE.forEach((r) => [r.plot ?? []].flat().forEach((s) => compile(s))));
});
describe.each(LESSONS.map((l) => [l.id, l] as const))('%s', (_id, l) => {
  const index = LESSONS.indexOf(l);
  it('has earlier, existing prerequisites', () =>
    l.prereqs.forEach((q) => {
      expect(BY_ID.has(q), q).toBe(true);
      expect(LESSONS.indexOf(BY_ID.get(q)!), q).toBeLessThan(index);
    }));
  it('has a figure, code, mistakes, exercises and a check', () => {
    expect(DEMOS.has(l.demo), l.demo).toBe(true);
    expect(l.unity.code).not.toBe('');
    expect(l.hlsl.code).not.toBe('');
    expect(l.graph.rows.length).toBeGreaterThan(0);
    expect(l.mistakes.length).toBeGreaterThanOrEqual(2);
    expect(l.exercises.length).toBeGreaterThanOrEqual(3);
    expect(l.check.length).toBeGreaterThanOrEqual(2);
    expect(l.minutes).toBeGreaterThan(0);
    l.formulas.forEach((f) => expect(f.vars.length, f.tex).toBeGreaterThan(0));
  });
  it('typesets all maths', () => {
    const all = [
      l.what,
      l.why,
      l.intuition,
      l.math,
      l.tries,
      l.application.body,
      ...l.formulas.flatMap((f) => [`$$${f.tex}$$`, ...f.vars.flat()]),
      ...l.mistakes.flatMap((m) => [m.wrong, m.fix]),
      ...l.exercises.flatMap((e) => [
        e.prompt,
        e.because,
        ...e.hints,
        ...('choices' in e ? e.choices.flatMap((c) => [c.text, c.why]) : []),
        ...('traps' in e ? e.traps.map((t) => t.why) : []),
      ]),
      ...l.check.flatMap((q) => [q.prompt, ...q.choices.flatMap((c) => [c.text, c.why])]),
    ];
    all.flatMap(tex).forEach((s) => typeset(s));
    all.forEach((s) => expect((s.replace(/`[^`]*`/g, '').match(/\$/g) ?? []).length % 2, s).toBe(0));
  });
  it('links only to real lessons', () =>
    [l.what, l.why, l.intuition, l.math, l.application.body, l.unity.text, l.tries, l.graph.text]
      .join(' ')
      .replace(/\[\[([^|\]]+)/g, (_m, id) => {
        expect(BY_ID.has(id), id).toBe(true);
        return '';
      }));
  it('has solvable, well-formed exercises', () => {
    for (const e of l.exercises) {
      expect(e.hints.length, e.title).toBeGreaterThan(0);
      expect(e.prompt, e.title).not.toBe('');
      if (e.type === 'mcq' || e.type === 'pick') {
        expect(e.choices.filter((c) => c.ok).length, e.title).toBe(1);
        expect(e.choices.length).toBeGreaterThanOrEqual(3);
      } else expect(e.because, e.title).not.toBe('');
      if (e.type === 'num') {
        expect(Number.isFinite(e.answer)).toBe(true);
        e.traps.forEach((t) => expect(Math.abs(t.value - e.answer), `${e.title} trap`).toBeGreaterThan(e.tol));
      }
      if (e.type === 'fill') expect(e.template.split('___').length - 1, e.title).toBe(e.blanks.length);
      if (e.type === 'bug') {
        expect(e.code[e.line - 1]?.trim(), e.title).toBeTruthy();
      }
      if (e.type === 'place')
        expect(Math.hypot(e.start[0] - e.target[0], e.start[1] - e.target[1]), e.title).toBeGreaterThan(e.tol * 2);
      if (e.type === 'match') {
        for (const p of e.params) {
          const t = e.target[p.k];
          expect(t, p.k).toBeGreaterThanOrEqual(p.min);
          expect(t).toBeLessThanOrEqual(p.max);
          const n = (t - p.min) / p.step;
          expect(Math.abs(n - Math.round(n)), `${e.title}: ${p.k} sits on a slider stop`).toBeLessThan(1e-6);
        }
      }
    }
    for (const q of l.check) {
      expect(q.choices.filter((c) => c.ok).length, q.prompt).toBe(1);
      expect(q.choices.length, q.prompt).toBe(3);
    }
  });
});
describe.each([...DEMOS.values()].map((d) => [d.id, d] as const))('demo %s', (_id, d) => {
  it('has typeset formulas and finite readouts', () => {
    const p = defaults(d),
      h = handleDefaults(d);
    if (d.tex) (typeof d.tex === 'function' ? d.tex(p, h) : d.tex).split('\\qquad').forEach((t) => typeset(t));
    for (const [, v] of d.readouts?.({ p, h, t: 1, mem: {} }) ?? []) expect(v).not.toMatch(/NaN|undefined$/);
    for (const q of d.params)
      if ('min' in q) {
        expect(q.v, q.k).toBeGreaterThanOrEqual(q.min);
        expect(q.v, q.k).toBeLessThanOrEqual(q.max);
      }
  });
});
