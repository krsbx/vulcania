import { colorWithOpacity, parseColor } from "@vulcania/animation";
import type { RectOptions } from "@vulcania/gpu";
import { describe, expect, test } from "bun:test";
import type { Painter } from "../paint.ts";
import { paintShadow } from "./shadow.ts";

function makeGpu(): {
  gpu: Painter;
  roundedRects: Array<RectOptions & { radius: number }>;
} {
  const roundedRects: Array<RectOptions & { radius: number }> = [];
  const gpu: Painter = {
    fillRect: () => {},
    fillRoundedRect: (o) => roundedRects.push(o),
    fillArc: () => {},
    fillRing: () => {},
    fillTriangles: () => {},
    drawTexture: () => {},
  };
  return { gpu, roundedRects };
}

describe("paintShadow", () => {
  test("skips when no boxShadow declared", () => {
    const { gpu, roundedRects } = makeGpu();
    paintShadow(gpu, { x: 0, y: 0, w: 10, h: 10 }, {}, undefined);
    expect(roundedRects).toHaveLength(0);
  });

  test("emits 4 concentric layers per shadow (single and array)", () => {
    const { gpu, roundedRects } = makeGpu();
    paintShadow(
      gpu,
      { x: 10, y: 20, w: 40, h: 30 },
      {
        boxShadow: [
          { x: 2, y: 4, blur: 8, spread: 2, color: "#000000" },
          { color: "#ff0000" },
        ],
      },
      4
    );

    expect(roundedRects).toHaveLength(8);
    expect(roundedRects[0]).toEqual({
      x: 10 + 2 - 6,
      y: 20 + 4 - 6,
      w: 40 + 12,
      h: 30 + 12,
      radius: 4 + 6,
      color: colorWithOpacity(parseColor("#000000"), 0.25),
    });
  });
});
