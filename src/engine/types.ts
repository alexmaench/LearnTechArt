import type * as THREE from 'three';
import type { V2 } from '../lib/vmath';
import type { Plot, ViewSpec } from './plot';

export type P = Record<string, number>;
export type H = Record<string, V2>;

/** `when` hides a control while it has no effect. */
export type Param = { when?: (p: P) => boolean } & (
  | { k: string; label: string; min: number; max: number; step: number; v: number; unit?: string }
  | { k: string; label: string; options: string[]; v: number }
  | { k: string; label: string; toggle: true; v: number }
);

export interface Handle {
  k: string;
  at: V2;
  label: string;
  color: string;
  /** Constrain or snap while dragging. */
  snap?: (v: V2, h: H, p: P) => V2;
}
export interface Scene {
  g: Plot;
  p: P;
  h: H;
  t: number;
  dt: number;
  mem: Record<string, any>;
}

interface Base {
  id: string;
  title: string;
  /** One sentence telling the learner what to do with it. */
  hint: string;
  params: Param[];
  handles?: Handle[];
  view?: ViewSpec;
  animated?: boolean;
  restartOnChange?: boolean;
  /** Lets one control set others, e.g. a recipe picker that loads slider values. */
  link?: (k: string, v: number) => P | undefined;
  tall?: boolean;
  /** KaTeX source; may depend on live values. */
  tex?: string | ((p: P, h: H) => string);
  /** Shader Graph rows, see components/NodeRows. */
  graph?: string[];
  readouts?: (s: { p: P; h: H; t: number; mem: Record<string, any> }) => [string, string][];
  /** Full lessons this demo belongs to; filled automatically for the lab and playground index. */
  tags?: string[];
}
export interface Demo2D extends Base {
  kind: '2d';
  draw(s: Scene): void;
  hlsl?: string | ((p: P, h: H) => string);
}
/** The HLSL shown to the learner is the exact source that runs (through the HLSL->GLSL shim). */
export interface DemoShader extends Base {
  kind: 'shader';
  hlsl: string;
  overlay?(s: Scene): void;
}
export interface ThreeCtx {
  THREE: typeof THREE;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  kit: import('./three-kit').Kit;
}
export interface Demo3D extends Base {
  kind: '3d';
  setup(c: ThreeCtx): (p: P, t: number) => void;
  hlsl?: string | ((p: P, h: H) => string);
}
export type Demo = Demo2D | DemoShader | Demo3D;

export const defaults = (d: Demo, preset: P = {}): P =>
  Object.fromEntries(d.params.map((q) => [q.k, preset[q.k] ?? q.v]));
export const handleDefaults = (d: Demo): H => Object.fromEntries((d.handles ?? []).map((q) => [q.k, q.at]));
