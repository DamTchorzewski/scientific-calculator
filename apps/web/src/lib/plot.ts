import type { Fn } from "./roots";

/** The visible window of the plane. */
export interface Viewport {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface Series {
  color: string;
  fn: Fn;
}

export interface Marker {
  x: number;
  y: number;
  color: string;
}

export interface Colors {
  background: string;
  grid: string;
  axis: string;
  text: string;
}

/** Everything a graph draws, in pixels; rendered to a canvas or written as SVG from the same data. */
export interface Scene {
  size: Size;
  background: string;
  lines: { x1: number; y1: number; x2: number; y2: number; color: string; width: number }[];
  labels: {
    x: number;
    y: number;
    text: string;
    color: string;
    align: "start" | "middle" | "end";
  }[];
  paths: { points: [number, number][]; color: string }[];
  dots: { x: number; y: number; color: string }[];
}

export const DEFAULT_VIEW: Viewport = { xMin: -10, xMax: 10, yMin: -7, yMax: 7 };

export const toPixelX = (x: number, v: Viewport, s: Size) =>
  ((x - v.xMin) / (v.xMax - v.xMin)) * s.width;
export const toPixelY = (y: number, v: Viewport, s: Size) =>
  s.height - ((y - v.yMin) / (v.yMax - v.yMin)) * s.height;
export const fromPixelX = (px: number, v: Viewport, s: Size) =>
  v.xMin + (px / s.width) * (v.xMax - v.xMin);
export const fromPixelY = (py: number, v: Viewport, s: Size) =>
  v.yMin + ((s.height - py) / s.height) * (v.yMax - v.yMin);

/** A "nice" step (1, 2 or 5 times a power of ten) for about `count` ticks over a range. */
export function niceStep(range: number, count = 8): number {
  const raw = range / count;
  const power = 10 ** Math.floor(Math.log10(raw));
  const fraction = raw / power;
  const nice = fraction < 1.5 ? 1 : fraction < 3.5 ? 2 : fraction < 7.5 ? 5 : 10;
  return nice * power;
}

export function ticks(min: number, max: number, count = 8): number[] {
  const step = niceStep(max - min, count);
  const out: number[] = [];
  for (let t = Math.ceil(min / step) * step; t <= max + step * 1e-9; t += step) {
    out.push(Math.abs(t) < step * 1e-9 ? 0 : Number(t.toPrecision(12)));
  }
  return out;
}

/** Zooms around a point of the plane by a factor (< 1 zooms in). */
export function zoom(v: Viewport, factor: number, cx: number, cy: number): Viewport {
  return {
    xMin: cx - (cx - v.xMin) * factor,
    xMax: cx + (v.xMax - cx) * factor,
    yMin: cy - (cy - v.yMin) * factor,
    yMax: cy + (v.yMax - cy) * factor,
  };
}

export function pan(v: Viewport, dx: number, dy: number): Viewport {
  return { xMin: v.xMin + dx, xMax: v.xMax + dx, yMin: v.yMin + dy, yMax: v.yMax + dy };
}

/** Samples f once per pixel column; a gap or a jump across the window (a pole) starts a new path. */
export function samplePaths(fn: Fn, v: Viewport, s: Size): [number, number][][] {
  const paths: [number, number][][] = [];
  let current: [number, number][] = [];
  const columns = Math.max(2, Math.round(s.width * 2));
  let lastY: number | undefined;
  for (let i = 0; i <= columns; i++) {
    const px = (i / columns) * s.width;
    const y = fn(fromPixelX(px, v, s));
    const py = toPixelY(y, v, s);
    const jump = lastY !== undefined && Math.abs(py - lastY) > s.height * 2;
    if (!Number.isFinite(y) || jump) {
      if (current.length > 1) paths.push(current);
      current = [];
      lastY = undefined;
      if (!Number.isFinite(y)) continue;
    }
    // Clamp far points so paths stay drawable; the slope towards the edge is kept.
    current.push([round(px), round(Math.max(-s.height, Math.min(2 * s.height, py)))]);
    lastY = py;
  }
  if (current.length > 1) paths.push(current);
  return paths;
}

const round = (n: number) => Math.round(n * 10) / 10;

/** A tick label without float noise: 0.30000000000000004 → 0.3. */
export const label = (t: number): string => String(Number(t.toPrecision(10)));

export function buildScene(
  v: Viewport,
  s: Size,
  series: Series[],
  markers: Marker[],
  colors: Colors,
): Scene {
  const scene: Scene = {
    size: s,
    background: colors.background,
    lines: [],
    labels: [],
    paths: [],
    dots: [],
  };
  const x0 = toPixelX(0, v, s);
  const y0 = toPixelY(0, v, s);
  const axisY = Math.min(Math.max(y0, 0), s.height);
  const axisX = Math.min(Math.max(x0, 0), s.width);
  for (const t of ticks(v.xMin, v.xMax, Math.max(2, Math.round(s.width / 90)))) {
    const px = round(toPixelX(t, v, s));
    scene.lines.push({ x1: px, y1: 0, x2: px, y2: s.height, color: colors.grid, width: 1 });
    if (t !== 0) {
      const ly = axisY > s.height - 20 ? s.height - 6 : axisY + 16;
      scene.labels.push({
        x: px,
        y: round(ly),
        text: label(t),
        color: colors.text,
        align: "middle",
      });
    }
  }
  for (const t of ticks(v.yMin, v.yMax, Math.max(2, Math.round(s.height / 70)))) {
    const py = round(toPixelY(t, v, s));
    scene.lines.push({ x1: 0, y1: py, x2: s.width, y2: py, color: colors.grid, width: 1 });
    if (t !== 0) {
      const lx = axisX < 40 ? 6 : axisX - 6;
      scene.labels.push({
        x: round(lx),
        y: py + 4,
        text: label(t),
        color: colors.text,
        align: axisX < 40 ? "start" : "end",
      });
    }
  }
  if (y0 >= 0 && y0 <= s.height) {
    scene.lines.push({
      x1: 0,
      y1: round(y0),
      x2: s.width,
      y2: round(y0),
      color: colors.axis,
      width: 1.5,
    });
  }
  if (x0 >= 0 && x0 <= s.width) {
    scene.lines.push({
      x1: round(x0),
      y1: 0,
      x2: round(x0),
      y2: s.height,
      color: colors.axis,
      width: 1.5,
    });
  }
  for (const item of series) {
    for (const points of samplePaths(item.fn, v, s))
      scene.paths.push({ points, color: item.color });
  }
  for (const m of markers) {
    scene.dots.push({
      x: round(toPixelX(m.x, v, s)),
      y: round(toPixelY(m.y, v, s)),
      color: m.color,
    });
  }
  return scene;
}

const escape = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** The scene as a standalone SVG document. */
export function sceneToSvg(scene: Scene): string {
  const { width, height } = scene.size;
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    `<rect width="100%" height="100%" fill="${scene.background}"/>`,
  ];
  for (const l of scene.lines) {
    parts.push(
      `<line x1="${l.x1}" y1="${l.y1}" x2="${l.x2}" y2="${l.y2}" stroke="${l.color}" stroke-width="${l.width}"/>`,
    );
  }
  for (const t of scene.labels) {
    parts.push(
      `<text x="${t.x}" y="${t.y}" fill="${t.color}" font-family="monospace" font-size="11" text-anchor="${t.align}">${escape(t.text)}</text>`,
    );
  }
  for (const p of scene.paths) {
    const d = p.points.map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join("");
    parts.push(
      `<path d="${d}" fill="none" stroke="${p.color}" stroke-width="2" stroke-linejoin="round"/>`,
    );
  }
  for (const d of scene.dots) {
    parts.push(
      `<circle cx="${d.x}" cy="${d.y}" r="4" fill="${d.color}" stroke="${scene.background}" stroke-width="1.5"/>`,
    );
  }
  parts.push("</svg>");
  return parts.join("\n");
}

/** Draws the scene on a 2D canvas context (already scaled for the device pixel ratio). */
export function drawScene(ctx: CanvasRenderingContext2D, scene: Scene): void {
  const { width, height } = scene.size;
  ctx.fillStyle = scene.background;
  ctx.fillRect(0, 0, width, height);
  for (const l of scene.lines) {
    ctx.strokeStyle = l.color;
    ctx.lineWidth = l.width;
    ctx.beginPath();
    ctx.moveTo(l.x1, l.y1);
    ctx.lineTo(l.x2, l.y2);
    ctx.stroke();
  }
  ctx.font = "11px monospace";
  for (const t of scene.labels) {
    ctx.fillStyle = t.color;
    ctx.textAlign = t.align === "middle" ? "center" : t.align === "start" ? "left" : "right";
    ctx.fillText(t.text, t.x, t.y);
  }
  ctx.lineWidth = 2;
  ctx.lineJoin = "round";
  for (const p of scene.paths) {
    ctx.strokeStyle = p.color;
    ctx.beginPath();
    p.points.forEach(([x, y], i) => {
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    });
    ctx.stroke();
  }
  for (const d of scene.dots) {
    ctx.fillStyle = d.color;
    ctx.strokeStyle = scene.background;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(d.x, d.y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}
