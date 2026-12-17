import { calculus } from './calculus';
import { foundations } from './foundations';
import { geometry } from './geometry';
import { graphics } from './graphics';
import { interpolation } from './interpolation';
import { matrices } from './matrices';
import { noise } from './noise';
import { physics } from './physics';
import { lab, techart } from './techart';
import { vectors } from './vectors';

export const DEMO_GROUPS = {
  Foundations: foundations,
  Geometry: geometry,
  Vectors: vectors,
  Matrices: matrices,
  Interpolation: interpolation,
  Calculus: calculus,
  Noise: noise,
  Physics: physics,
  Graphics: graphics,
  'Technical art': techart,
  Combined: lab,
};
export const DEMOS = new Map(
  Object.values(DEMO_GROUPS)
    .flat()
    .map((d) => [d.id, d]),
);
