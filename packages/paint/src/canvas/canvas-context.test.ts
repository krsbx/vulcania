import type { TextDrawOptions, TriangleOptions } from "@vulcania/gpu";
import { Path2D } from "@vulcania/tessellation";
import { describe, expect, test } from "bun:test";
import type { Painter, TextPainter } from "../paint.ts";
import { CanvasContext } from "./canvas-context.ts";

function makeRecorder(): {
  gpu: Painter;
  triangles: TriangleOptions[];
} {
  const triangles: TriangleOptions[] = [];
  const gpu: Painter = {
    fillRect: () => {},
    fillRoundedRect: () => {},
    fillArc: () => {},
    fillRing: () => {},
    fillTriangles: (opts) => {
      triangles.push(opts);
    },
    drawTexture: () => {},
  };
  return { gpu, triangles };
}

describe("CanvasContext", () => {
  test("builds and fills internal path with chaining", () => {
    const { gpu, triangles } = makeRecorder();
    const ctx = new CanvasContext({ gpu, x: 10, y: 20 });
    ctx.fillStyle = "#ff0000";
    ctx.globalAlpha = 0.5;

    const returned = ctx
      .beginPath()
      .moveTo(0, 0)
      .lineTo(10, 0)
      .lineTo(10, 10)
      .arc(5, 5, 3, 0, Math.PI, false)
      .arcTo(10, 10, 20, 10, 2)
      .rect(0, 0, 5, 5)
      .quadraticCurveTo(5, 0, 10, 10)
      .bezierCurveTo(2, 2, 8, 2, 10, 10)
      .closePath()
      .fill();

    expect(returned).toBe(ctx);
    expect(triangles.length).toBe(1);
    expect(triangles[0]!.positions.length).toBeGreaterThan(0);
  });

  test("arcTo throws when no current point exists", () => {
    const { gpu } = makeRecorder();
    const ctx = new CanvasContext({ gpu, x: 0, y: 0 });
    expect(() => ctx.arcTo(10, 0, 10, 10, 5)).toThrow(
      "arcTo requires a current point"
    );
  });

  test("fill accepts an explicit Path2D argument", () => {
    const { gpu, triangles } = makeRecorder();
    const ctx = new CanvasContext({ gpu, x: 0, y: 0 });
    const path = new Path2D();
    path.rect({ x: 0, y: 0, width: 10, height: 10 });
    ctx.fill(path);
    expect(triangles).toHaveLength(1);
    expect(triangles[0]!.positions.length).toBeGreaterThan(0);
  });

  test("stroke handles open, closed, degenerate, and foldback paths", () => {
    const { gpu, triangles } = makeRecorder();
    const ctx = new CanvasContext({ gpu, x: 0, y: 0 });
    ctx.strokeStyle = "#00ff00";
    ctx.lineWidth = 4;

    // Single-point path (n < 2) skipped cleanly
    ctx.beginPath().moveTo(5, 5).stroke();
    expect(triangles[0]!.positions).toHaveLength(0);

    // Closed rectangle path
    ctx.beginPath().rect(0, 0, 20, 10).stroke();
    expect(triangles[1]!.positions.length).toBeGreaterThan(0);

    // Open path with 180° anti-parallel foldback (hits bisectLen < 1e-6)
    ctx.beginPath().moveTo(0, 0).lineTo(10, 0).lineTo(0, 0).stroke();
    expect(triangles[2]!.positions.length).toBeGreaterThan(0);

    // Path with zero-length segment (hits lenIn === 0 && lenOut > 0)
    ctx.beginPath().moveTo(0, 0).lineTo(0, 0).lineTo(10, 0).stroke();
    expect(triangles[3]!.positions.length).toBeGreaterThan(0);

    // Near-180° foldback where bisectLen >= 1e-6 but |proj| < 1e-6
    const theta = 1.5e-6;
    ctx
      .beginPath()
      .moveTo(0, 0)
      .lineTo(1, 0)
      .lineTo(1 - Math.cos(theta), Math.sin(theta))
      .stroke();
    expect(triangles[4]!.positions.length).toBeGreaterThan(0);
  });

  test("fillRect and strokeRect emit triangles in screen space", () => {
    const { gpu, triangles } = makeRecorder();
    const ctx = new CanvasContext({ gpu, x: 5, y: 5 });
    ctx.fillStyle = "#112233";
    ctx.strokeStyle = "#445566";
    ctx.lineWidth = 2;

    ctx.fillRect(10, 20, 30, 40);
    expect(triangles[0]!.positions).toEqual([
      15, 25, 45, 25, 45, 65, 15, 25, 45, 65, 15, 65,
    ]);

    ctx.strokeRect(0, 0, 10, 20);
    expect(triangles[1]!.positions.length).toBe(4 * 12);

    // Zero-size rect skips zero-length edges
    ctx.strokeRect(0, 0, 0, 0);
    expect(triangles[2]!.positions).toHaveLength(0);
  });

  test("fillText and measureText delegate to font and throw when missing", () => {
    const { gpu } = makeRecorder();
    const noFontCtx = new CanvasContext({ gpu, x: 0, y: 0 });
    expect(() => noFontCtx.fillText("hi", 0, 0)).toThrow(
      "fillText requires a font"
    );
    expect(() => noFontCtx.measureText("hi")).toThrow(
      "measureText requires a font"
    );

    const noMeasureFont: TextPainter = { draw: () => {} };
    const noMeasureCtx = new CanvasContext({
      gpu,
      x: 0,
      y: 0,
      font: noMeasureFont,
    });
    expect(() => noMeasureCtx.measureText("hi")).toThrow(
      "no measure implementation"
    );

    const drawn: TextDrawOptions[] = [];
    const font: TextPainter = {
      draw: (_g, opts) => drawn.push(opts),
      measure: (text) => ({ width: text.length * 8, height: 16 }),
    };
    const ctx = new CanvasContext({ gpu, x: 10, y: 20, font });
    ctx.fillText("ab", 3, 4);
    expect(drawn).toHaveLength(1);
    expect(drawn[0]!.x).toBe(13);
    expect(drawn[0]!.y).toBe(24);
    expect(drawn[0]!.text).toBe("ab");
    expect(ctx.measureText("abc")).toEqual({ width: 24 });
  });

  test("transforms, save, and restore preserve and pop state", () => {
    const { gpu, triangles } = makeRecorder();
    const ctx = new CanvasContext({ gpu, x: 0, y: 0 });

    // restore on empty stack is a safe no-op
    expect(ctx.restore()).toBe(ctx);

    ctx.fillStyle = "#ff0000";
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.8;
    ctx.save();

    ctx.fillStyle = "#0000ff";
    ctx.lineWidth = 9;
    ctx.globalAlpha = 0.2;
    ctx.translate(10, 20).rotate(Math.PI / 2).scale(2, 3);
    ctx.transform({ a: 1, b: 0, c: 0, d: 1, e: 5, f: 6 });

    ctx.restore();
    expect(ctx.fillStyle).toBe("#ff0000");
    expect(ctx.lineWidth).toBe(3);
    expect(ctx.globalAlpha).toBe(0.8);

    ctx.fillRect(0, 0, 10, 10);
    expect(triangles[0]!.positions.slice(0, 2)).toEqual([0, 0]);
  });
});
