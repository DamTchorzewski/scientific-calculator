import { describe, expect, it } from "vitest";
import {
  buildScene,
  DEFAULT_VIEW,
  fromPixelX,
  label,
  niceStep,
  pan,
  samplePaths,
  sceneToSvg,
  ticks,
  toPixelX,
  toPixelY,
  zoom,
} from "./plot";

const size = { width: 400, height: 300 };
const colors = { background: "#fff", grid: "#eee", axis: "#333", text: "#555" };

describe("plot geometry", () => {
  it("maps the plane to pixels and back", () => {
    expect(toPixelX(0, DEFAULT_VIEW, size)).toBe(200);
    expect(toPixelY(0, DEFAULT_VIEW, size)).toBe(150);
    expect(fromPixelX(400, DEFAULT_VIEW, size)).toBe(10);
  });

  it("picks nice ticks", () => {
    expect(niceStep(20, 8)).toBe(2);
    expect(niceStep(1, 8)).toBe(0.1);
    expect(ticks(-1, 1, 4)).toEqual([-1, -0.5, 0, 0.5, 1]);
    expect(label(0.30000000000000004)).toBe("0.3");
  });

  it("zooms around a point and pans", () => {
    expect(zoom(DEFAULT_VIEW, 0.5, 0, 0)).toEqual({ xMin: -5, xMax: 5, yMin: -3.5, yMax: 3.5 });
    expect(zoom(DEFAULT_VIEW, 0.5, 10, 0).xMax).toBe(10);
    expect(pan(DEFAULT_VIEW, 1, -1)).toEqual({ xMin: -9, xMax: 11, yMin: -8, yMax: 6 });
  });
});

describe("sampling", () => {
  it("draws a line as one path", () => {
    expect(samplePaths((x) => x, DEFAULT_VIEW, size)).toHaveLength(1);
  });

  it("breaks at gaps and poles", () => {
    expect(samplePaths((x) => (x < 0 ? Number.NaN : x), DEFAULT_VIEW, size)).toHaveLength(1);
    expect(samplePaths((x) => 1 / x, DEFAULT_VIEW, size).length).toBeGreaterThanOrEqual(2);
  });
});

describe("svg export", () => {
  it("writes a standalone SVG with the curves, axes and markers", () => {
    const scene = buildScene(
      DEFAULT_VIEW,
      size,
      [{ color: "#c00", fn: Math.sin }],
      [{ x: 0, y: 0, color: "#c00" }],
      colors,
    );
    const svg = sceneToSvg(scene);
    expect(svg).toMatch(/^<svg xmlns="http:\/\/www.w3.org\/2000\/svg"/);
    expect(svg).toContain('stroke="#c00"');
    expect(svg).toContain('<circle cx="200" cy="150"');
    expect(svg).toContain(">-5</text>");
    expect(svg.trim().endsWith("</svg>")).toBe(true);
  });
});
