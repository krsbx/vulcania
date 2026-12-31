import { colorWithOpacity, parseColor } from "@vulcania/animation";
import type { RectOptions } from "@vulcania/gpu";
import { describe, expect, test } from "bun:test";
import type { Painter } from "../paint.ts";
import { fillShape, paintBackground, paintBorder } from "./shape.ts";

function makeGpu(): {
  gpu: Painter;
  rects: RectOptions[];
  roundedRects: Array<RectOptions & { radius: number }>;
} {
  const rects: RectOptions[] = [];
  const roundedRects: Array<RectOptions & { radius: number }> = [];
  const gpu: Painter = {
    fillRect: (o) => rects.push(o),
    fillRoundedRect: (o) => roundedRects.push(o),
    fillArc: () => {},
    fillRing: () => {},
    fillTriangles: () => {},
    drawTexture: () => {},
  };
  return { gpu, rects, roundedRects };
}

describe("shape primitives", () => {
  test("fillShape chooses fillRect or fillRoundedRect based on radius", () => {
    const { gpu, rects, roundedRects } = makeGpu();
    const color = parseColor("#ff0000");

    fillShape(gpu, { x: 1, y: 2, w: 10, h: 20 }, undefined, color);
    fillShape(gpu, { x: 1, y: 2, w: 10, h: 20 }, 6, color);

    expect(rects).toHaveLength(1);
    expect(roundedRects).toHaveLength(1);
    expect(roundedRects[0]!.radius).toBe(6);
  });

  test("paintBorder expands box by borderWidth and skips when missing", () => {
    const { gpu, rects, roundedRects } = makeGpu();

    paintBorder(gpu, { x: 10, y: 10, w: 20, h: 20 }, {}, undefined);
    expect(rects).toHaveLength(0);

    paintBorder(
      gpu,
      { x: 10, y: 10, w: 20, h: 20 },
      { borderWidth: 4, borderColor: "#00ff00" },
      8
    );
    expect(roundedRects).toHaveLength(1);
    expect(roundedRects[0]).toEqual({
      x: 8,
      y: 8,
      w: 24,
      h: 24,
      radius: 10,
      color: parseColor("#00ff00"),
    });
  });

  test("paintBackground applies opacity and skips when backgroundColor absent", () => {
    const { gpu, rects } = makeGpu();

    paintBackground(gpu, { x: 0, y: 0, w: 10, h: 10 }, {}, undefined);
    expect(rects).toHaveLength(0);

    paintBackground(
      gpu,
      { x: 0, y: 0, w: 10, h: 10 },
      { backgroundColor: "#0000ff", opacity: 0.5 },
      undefined
    );
    expect(rects).toHaveLength(1);
    expect(rects[0]!.color).toBe(
      colorWithOpacity(parseColor("#0000ff"), 0.5)
    );
  });
});
