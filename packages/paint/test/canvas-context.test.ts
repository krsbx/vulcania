import { parseColor } from "@vulcania/animation";
import type { TriangleOptions } from "@vulcania/gpu";
import { Path2D } from "@vulcania/tessellation";
import { describe, expect, test } from "bun:test";
import { CanvasContext } from "../src/canvas/index.ts";
import type { Painter } from "../src/index.ts";

/** Records every fillTriangles emission. */
function recordingGpu(): { gpu: Painter; triangles: TriangleOptions[] } {
  const triangles: TriangleOptions[] = [];

  const gpu: Painter = {
    fillRect: () => {},
    fillRoundedRect: () => {},
    fillArc: () => {},
    fillRing: () => {},
    fillTriangles: (o) => triangles.push(o),
    drawTexture: () => {},
  };

  return { gpu, triangles };
}

describe("CanvasContext", () => {
  test("fill bakes the widget origin into positions", () => {
    const { gpu, triangles } = recordingGpu();
    const ctx = new CanvasContext({ gpu, x: 100, y: 50 });

    ctx.fillStyle = "#ff0000";
    ctx.beginPath();
    ctx.rect(0, 0, 10, 20);
    ctx.fill();

    expect(triangles).toHaveLength(1);
    // Square 10×20 → 2 triangles → 6 vertices → 12 floats.
    expect(triangles[0]!.positions).toHaveLength(12);
    // First vertex = (origin + rect origin).
    expect(triangles[0]!.positions[0]).toBe(100);
    expect(triangles[0]!.positions[1]).toBe(50);
    // Second vertex = (origin + rect far-x).
    expect(triangles[0]!.positions[2]).toBe(110);
    expect(triangles[0]!.color).toBe(parseColor("#ff0000"));
  });

  test("translate composes; fillRect emits transformed corners", () => {
    const { gpu, triangles } = recordingGpu();
    const ctx = new CanvasContext({ gpu, x: 0, y: 0 });

    ctx.translate(10, 5);
    ctx.fillRect(0, 0, 10, 10);

    const positions = triangles[0]!.positions;
    expect(positions[0]).toBe(10);
    expect(positions[1]).toBe(5);
    expect(positions[2]).toBe(20);
    expect(positions[3]).toBe(5);
  });

  test("rotate maps geometry through the matrix (90° = +y for +x)", () => {
    const { gpu, triangles } = recordingGpu();
    const ctx = new CanvasContext({ gpu, x: 0, y: 0 });

    ctx.rotate(Math.PI / 2);
    ctx.fillRect(10, 0, 10, 10);

    const positions = triangles[0]!.positions;
    // (10, 0) → (0, 10); (20, 0) → (0, 20)
    expect(positions[0]).toBeCloseTo(0, 9);
    expect(positions[1]).toBeCloseTo(10, 9);
    expect(positions[2]).toBeCloseTo(0, 9);
    expect(positions[3]).toBeCloseTo(20, 9);
  });

  test("save/restore reverts transforms and styles", () => {
    const { gpu, triangles } = recordingGpu();
    const ctx = new CanvasContext({ gpu, x: 0, y: 0 });

    ctx.translate(50, 0);
    ctx.save();
    ctx.translate(10, 0);
    ctx.fillStyle = "#00ff00";
    ctx.restore();

    ctx.fillRect(0, 0, 1, 1);

    // Back to the +50 frame, fillStyle back to default.
    expect(triangles[0]!.positions[0]).toBe(50);
    expect(triangles[0]!.color).toBe(parseColor("#000000"));
  });

  test("stroke expands a segment into a miter quad — two triangles", () => {
    const { gpu, triangles } = recordingGpu();
    const ctx = new CanvasContext({ gpu, x: 0, y: 0 });

    ctx.lineWidth = 2;
    ctx.strokeStyle = "#00f";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(10, 0);
    ctx.stroke();

    expect(triangles).toHaveLength(1);
    const positions = triangles[0]!.positions;
    expect(positions).toHaveLength(12); // one segment = 2 triangles

    // HalfWidth 1: left side at y=+1, right at y=-1
    expect(positions[0]).toBe(0);
    expect(positions[1]).toBe(1);
    expect(positions[2]).toBe(0);
    expect(positions[3]).toBe(-1);
    expect(positions[4]).toBe(10);
    expect(positions[5]).toBe(1);
    expect(triangles[0]!.color).toBe(parseColor("#00f"));
  });

  test("globalAlpha folds into the packed color", () => {
    const { gpu, triangles } = recordingGpu();
    const ctx = new CanvasContext({ gpu, x: 0, y: 0 });

    ctx.fillStyle = "#ff0000";
    ctx.globalAlpha = 0.5;
    ctx.fillRect(0, 0, 1, 1);

    const color = triangles[0]!.color;
    // Alpha byte is the high byte of the packed ABGR color (0.5 → 128).
    expect((color >>> 24) & 255).toBe(128);
  });

  test("fill/measureText without a font throw", () => {
    const { gpu } = recordingGpu();
    const ctx = new CanvasContext({ gpu, x: 0, y: 0 });

    expect(() => ctx.fillText("hi", 0, 0)).toThrow(/font/);
    expect(() => ctx.measureText("hi")).toThrow(/font/);
  });

  test("fill(path) fills a foreign path, not the internal one", () => {
    const { gpu, triangles } = recordingGpu();
    const ctx = new CanvasContext({ gpu, x: 0, y: 0 });

    // Internal path holds a big square — the explicit argument wins.
    ctx.beginPath();
    ctx.rect(0, 0, 1000, 1000);

    const foreign = new Path2D().rect({ x: 0, y: 0, width: 5, height: 5 });
    ctx.fillStyle = "#123456";
    ctx.fill(foreign);

    expect(triangles).toHaveLength(1);
    // 5×5 square → 6 vertices, not the 1000×1000 square.
    expect(triangles[0]!.positions).toHaveLength(12);
    expect(triangles[0]!.positions[2]).toBe(5);
    expect(triangles[0]!.color).toBe(parseColor("#123456"));
  });
});
