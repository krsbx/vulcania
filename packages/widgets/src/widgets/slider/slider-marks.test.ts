import { STATES_NONE } from "@vulcania/core";
import type { PaintContext, Painter } from "@vulcania/paint";
import { describe, expect, test } from "bun:test";
import { paintSliderMarks } from "./slider-marks.ts";

describe("paintSliderMarks", () => {
  test("skips empty/out-of-range and paints horizontal and vertical marks", () => {
    const rects: Array<{ x: number; y: number }> = [];
    const texts: string[] = [];
    const ctx: PaintContext = {
      gpu: {
        fillRect: (opts: { x: number; y: number }) => {
          rects.push(opts);
        },
      } as unknown as Painter,
      font: {
        draw: (_gpu, opts) => {
          texts.push(opts.text);
        },
      },
      statesOf: () => STATES_NONE,
      painters: new Map(),
    };

    paintSliderMarks(ctx, {
      marks: [],
      min: 0,
      max: 100,
      x: 0,
      y: 0,
      width: 200,
      height: 24,
      trackX: 0,
      trackY: 10,
      isVertical: false,
    });
    expect(rects).toHaveLength(0);

    paintSliderMarks(ctx, {
      marks: [
        { value: -5, label: "under" },
        { value: 50, label: "mid" },
        { value: 105, label: "over" },
      ],
      min: 0,
      max: 100,
      x: 0,
      y: 0,
      width: 200,
      height: 24,
      trackX: 0,
      trackY: 10,
      isVertical: false,
    });
    expect(rects).toHaveLength(1);
    expect(texts).toEqual(["mid"]);

    paintSliderMarks(ctx, {
      marks: [{ value: 100, label: "top" }],
      min: 0,
      max: 100,
      x: 0,
      y: 0,
      width: 24,
      height: 200,
      trackX: 10,
      trackY: 0,
      isVertical: true,
    });
    expect(rects).toHaveLength(2);
    expect(texts).toEqual(["mid", "top"]);
  });
});
