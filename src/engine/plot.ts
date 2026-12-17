/** World-space drawing surface over a 2D canvas. Demos draw in maths units; Plot owns the pixels. */
import { C, FONT } from './palette';
import type { V2 } from '../lib/vmath';

export interface ViewSpec {
  x: V2;
  y: V2;
  /** Same scale on both axes, never distorts angles. */ equal?: boolean;
  pad?: number;
}

export function fitView(v: ViewSpec, w: number, h: number) {
  let [x0, x1] = v.x,
    [y0, y1] = v.y;
  const pad = v.pad ?? 0;
  if (v.equal) {
    const s = Math.max((x1 - x0) / w, (y1 - y0) / h),
      cx = (x0 + x1) / 2,
      cy = (y0 + y1) / 2;
    x0 = cx - (s * w) / 2;
    x1 = cx + (s * w) / 2;
    y0 = cy - (s * h) / 2;
    y1 = cy + (s * h) / 2;
  } else if (pad) {
    const px = ((x1 - x0) * pad) / (w - 2 * pad),
      py = ((y1 - y0) * pad) / (h - 2 * pad);
    x0 -= px;
    x1 += px;
    y0 -= py;
    y1 += py;
  }
  return { x0, x1, y0, y1 };
}
const niceStep = (span: number, px: number, target = 70) => {
  const raw = (span * target) / px,
    p = 10 ** Math.floor(Math.log10(raw)),
    m = raw / p;
  return p * (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10);
};
const tick = (v: number) => String(+v.toFixed(6)).replace('-', '−');

export class Plot {
  x0 = 0;
  x1 = 1;
  y0 = 0;
  y1 = 1;
  constructor(
    public ctx: CanvasRenderingContext2D,
    public w: number,
    public h: number,
    view: ViewSpec,
  ) {
    Object.assign(this, fitView(view, w, h));
  }
  X = (x: number) => ((x - this.x0) / (this.x1 - this.x0)) * this.w;
  Y = (y: number) => this.h - ((y - this.y0) / (this.y1 - this.y0)) * this.h;
  /** Pixels per world unit along x. */
  get s() {
    return this.w / (this.x1 - this.x0);
  }

  clear(c: string = C.bg) {
    this.ctx.globalAlpha = 1;
    this.ctx.fillStyle = c;
    this.ctx.fillRect(0, 0, this.w, this.h);
  }

  axes({ labels = true, xl = '', yl = '', step = 0 } = {}) {
    const { ctx: c, w, h } = this;
    const sx = step || niceStep(this.x1 - this.x0, w),
      sy = step || niceStep(this.y1 - this.y0, h, 50);
    c.lineWidth = 1;
    c.font = `12px ${FONT}`;
    const ax = Math.min(w - 1, Math.max(0, this.X(0))),
      ay = Math.min(h - 1, Math.max(0, this.Y(0)));
    for (let x = Math.ceil(this.x0 / sx) * sx; x <= this.x1; x += sx) this.seg([x, this.y0], [x, this.y1], C.grid, 1);
    for (let y = Math.ceil(this.y0 / sy) * sy; y <= this.y1; y += sy) this.seg([this.x0, y], [this.x1, y], C.grid, 1);
    c.strokeStyle = C.axis;
    c.beginPath();
    c.moveTo(0, ay);
    c.lineTo(w, ay);
    c.moveTo(ax, 0);
    c.lineTo(ax, h);
    c.stroke();
    if (labels) {
      c.fillStyle = C.mute;
      c.textAlign = 'center';
      c.textBaseline = ay > h - 20 ? 'bottom' : 'top';
      for (let x = Math.ceil(this.x0 / sx) * sx; x <= this.x1; x += sx) {
        const px = this.X(x);
        if (Math.abs(x) > 1e-9 && px > 14 && px < w - 14) c.fillText(tick(x), px, ay > h - 20 ? ay - 4 : ay + 5);
      }
      c.textAlign = ax > w - 40 ? 'right' : 'left';
      c.textBaseline = 'middle';
      for (let y = Math.ceil(this.y0 / sy) * sy; y <= this.y1; y += sy) {
        const py = this.Y(y);
        if (Math.abs(y) > 1e-9 && py > 10 && py < h - 10) c.fillText(tick(y), ax > w - 40 ? ax - 6 : ax + 6, py);
      }
    }
    if (xl) this.label(xl, w - 8, ay - 14, C.mute, 'right');
    if (yl) this.label(yl, Math.min(ax + 30, w - 60), 12, C.mute, 'left');
  }
  seg(a: V2, b: V2, color: string = C.ink, width = 2, dash: number[] = []) {
    const c = this.ctx;
    c.strokeStyle = color;
    c.lineWidth = width;
    c.setLineDash(dash);
    c.beginPath();
    c.moveTo(this.X(a[0]), this.Y(a[1]));
    c.lineTo(this.X(b[0]), this.Y(b[1]));
    c.stroke();
    c.setLineDash([]);
  }
  path(pts: V2[], color: string = C.r, width = 2.5, { close = false, fill = '', dash = [] as number[] } = {}) {
    const c = this.ctx;
    c.beginPath();
    let pen = false;
    for (const [x, y] of pts) {
      if (!Number.isFinite(y) || !Number.isFinite(x)) {
        pen = false;
        continue;
      }
      const px = this.X(x),
        py = Math.max(-1e4, Math.min(1e4, this.Y(y)));
      pen ? c.lineTo(px, py) : c.moveTo(px, py);
      pen = true;
    }
    if (close) c.closePath();
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    if (width > 0) {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.lineJoin = 'round';
      c.lineCap = 'round';
      c.setLineDash(dash);
      c.stroke();
      c.setLineDash([]);
      c.lineCap = 'butt';
    }
  }
  fn(f: (x: number) => number, color: string = C.r, width = 2.5, dash: number[] = [], from = this.x0, to = this.x1) {
    const n = Math.max(2, Math.round((this.X(to) - this.X(from)) / 1.5)),
      pts: V2[] = [];
    let prev = NaN;
    for (let i = 0; i <= n; i++) {
      const x = from + ((to - from) * i) / n,
        y = f(x);
      if (Math.abs(y - prev) > (this.y1 - this.y0) * 1.5) pts.push([x, NaN]); // break at asymptotes
      pts.push([x, y]);
      prev = y;
    }
    this.path(pts, color, width, { dash });
  }
  arrow(a: V2, b: V2, color: string = C.a, label = '', width = 3) {
    const c = this.ctx,
      ax = this.X(a[0]),
      ay = this.Y(a[1]),
      bx = this.X(b[0]),
      by = this.Y(b[1]);
    const L = Math.hypot(bx - ax, by - ay);
    if (L < 1) return;
    const ux = (bx - ax) / L,
      uy = (by - ay) / L,
      hd = Math.min(11, L * 0.5);
    c.strokeStyle = c.fillStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(ax, ay);
    c.lineTo(bx - ux * hd, by - uy * hd);
    c.stroke();
    c.beginPath();
    c.moveTo(bx, by);
    c.lineTo(bx - ux * hd - uy * hd * 0.5, by - uy * hd + ux * hd * 0.5);
    c.lineTo(bx - ux * hd + uy * hd * 0.5, by - uy * hd - ux * hd * 0.5);
    c.fill();
    if (label) this.label(label, bx + ux * 16 - (Math.abs(ux) < 0.3 ? -12 : 0), by + uy * 16, color, 'center', 14, 600);
  }
  dot(a: V2, color: string = C.ink, r = 5, label = '') {
    const c = this.ctx;
    c.fillStyle = color;
    c.beginPath();
    c.arc(this.X(a[0]), this.Y(a[1]), r, 0, 7);
    c.fill();
    if (label) this.label(label, this.X(a[0]) + r + 6, this.Y(a[1]) - r - 6, color, 'left', 13, 600);
  }
  circle(a: V2, r: number, color: string = C.mute, width = 1.5, fill = '', dash: number[] = []) {
    const c = this.ctx;
    c.beginPath();
    c.ellipse(this.X(a[0]), this.Y(a[1]), Math.abs(r * this.s), Math.abs((r * this.h) / (this.y1 - this.y0)), 0, 0, 7);
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    if (width) {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.setLineDash(dash);
      c.stroke();
      c.setLineDash([]);
    }
  }
  arc(a: V2, r: number, from: number, to: number, color: string = C.ink, width = 2) {
    const pts: V2[] = [],
      n = 48;
    for (let i = 0; i <= n; i++) {
      const q = from + ((to - from) * i) / n;
      pts.push([a[0] + r * Math.cos(q), a[1] + r * Math.sin(q)]);
    }
    this.path(pts, color, width);
  }
  rect(x: number, y: number, w: number, h: number, fill: string, stroke = '') {
    const c = this.ctx,
      X = this.X(x),
      Y = this.Y(y + h),
      W = this.X(x + w) - X,
      H = this.Y(y) - Y;
    if (fill) {
      c.fillStyle = fill;
      c.fillRect(X, Y, W, H);
    }
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = 1;
      c.strokeRect(X, Y, W, H);
    }
  }
  text(s: string, at: V2, color: string = C.ink, align: CanvasTextAlign = 'left', size = 13, dy = 0) {
    this.label(s, this.X(at[0]), this.Y(at[1]) + dy, color, align, size);
  }
  /** Pixel-space label with a halo, so it stays readable on top of lines. */
  label(
    s: string,
    x: number,
    y: number,
    color: string = C.ink,
    align: CanvasTextAlign = 'left',
    size = 13,
    weight = 500,
  ) {
    const c = this.ctx;
    c.font = `${weight} ${size}px ${FONT}`;
    c.textAlign = align;
    c.textBaseline = 'middle';
    const tw = c.measureText(s).width,
      off = align === 'center' ? tw / 2 : align === 'right' ? tw : 0;
    x = Math.max(off + 4, Math.min(this.w - (tw - off) - 4, x));
    y = Math.max(10, Math.min(this.h - 10, y));
    c.lineWidth = 4;
    c.strokeStyle = C.bg;
    c.lineJoin = 'round';
    c.strokeText(s, x, y);
    c.fillStyle = color;
    c.fillText(s, x, y);
  }
}
