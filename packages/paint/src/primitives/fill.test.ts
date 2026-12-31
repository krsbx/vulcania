import { parseColor } from "@vulcania/animation";
import { Palette } from "@vulcania/core";
import type { RectOptions } from "@vulcania/gpu";
import { describe, expect, test } from "bun:test";
import type { Painter } from "../paint.ts";
import {
  fillRatio,
  paintContinuousFill,
  paintSteppedFill,
} from "./fill.ts";

function makeGpu(): {
  gpu: Painter;
  rects: RectOptions[];
} {
  const rects: RectOptions[] = [];
  const gpu: Painter = {
    fillRect: (o) => rects.push(o),
    fillRoundedRect: () => {},
    fillArc: () => {},
    fillRing: () => {},
    fillTriangles: () => {},
    drawTexture: () => {},
  };
  return { gpu, rects };
}

describe("fill primitives", () => {
  test("fillRatio delegates to valueToRatio with defaults", () => {
    expect(fillRatio({})).toBe(0);
    expect(fillRatio({ value: 5, min: 0, max: 10 })).toBe(0.5);
    expect(fillRatio({ value: 20, min: 0, max: 10 })).toBe(1);
  });

  test("paintContinuousFill supports horizontal/vertical and forward/backward", () => {
    const { gpu, rects } = makeGpu();

    paintContinuousFill({
      gpu,
      x: 0,
      y: 0,
      w: 100,
      h: 20,
      isHorizontal: true,
      isForward: false,
      ratio: 0.4,
      fillStyle: { backgroundColor: "#00ff00" },
      colorOverride: "#ff0000",
    });

    paintContinuousFill({
      gpu,
      x: 0,
      y: 0,
      w: 20,
      h: 100,
      isHorizontal: false,
      isForward: false,
      ratio: 0.25,
      fillStyle: {},
    });

    expect(rects).toHaveLength(2);
    expect(rects[0]).toEqual({
      x: 60,
      y: 0,
      w: 40,
      h: 20,
      color: parseColor("#ff0000"),
    });
    expect(rects[1]).toEqual({
      x: 0,
      y: 75,
      w: 20,
      h: 25,
      color: parseColor(Palette.accent),
    });
  });

  test("paintSteppedFill paints only filled segments with midpoint colorStops", () => {
    const { gpu, rects } = makeGpu();

    paintSteppedFill({
      gpu,
      x: 0,
      y: 0,
      w: 46,
      h: 10,
      isHorizontal: true,
      isForward: true,
      steps: 4,
      stepGap: 2,
      filledSegments: 2,
      fillStyle: { backgroundColor: "#000000" },
      colorStops: [
        { at: 0, color: "#00ff00" },
        { at: 0.3, color: "#ff0000" },
      ],
    });

    expect(rects).toHaveLength(2);
    expect(rects[0]!.x).toBe(0);
    expect(rects[0]!.w).toBe(10);
    expect(rects[0]!.color).toBe(parseColor("#00ff00"));
    expect(rects[1]!.x).toBe(12);
    expect(rects[1]!.color).toBe(parseColor("#ff0000"));
  });

  test("paintSteppedFill backward fills highest indices in vertical mode", () => {
    const { gpu, rects } = makeGpu();

    paintSteppedFill({
      gpu,
      x: 0,
      y: 0,
      w: 10,
      h: 46,
      isHorizontal: false,
      isForward: false,
      steps: 4,
      stepGap: 2,
      filledSegments: 1,
      fillStyle: { backgroundColor: "#0000ff" },
    });

    expect(rects).toHaveLength(1);
    expect(rects[0]!.y).toBe(36);
  });
});
