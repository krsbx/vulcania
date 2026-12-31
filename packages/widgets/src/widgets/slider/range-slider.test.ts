import { describe, expect, test } from "bun:test";
import { ProgressBarOrientation } from "@vulcania/layout";
import { PaintOpKind, renderHeadless } from "../../harness.ts";
import { RangeSlider } from "../range-slider.ts";

describe("paintRangeSlider", () => {
  test("paints vertical orientation track, fill, and handles", () => {
    const { ops } = renderHeadless(
      RangeSlider({
        value: [20, 80],
        min: 0,
        max: 100,
        orientation: ProgressBarOrientation.Vertical,
        style: { width: 40, height: 200 },
      }),
      { width: 200, height: 240 }
    );

    expect(ops.length).toBeGreaterThan(0);
    expect(ops.some((op) => op.op === PaintOpKind.RoundedRect)).toBe(true);
  });

  test("paints horizontal orientation track, fill, and handles", () => {
    const { ops } = renderHeadless(
      RangeSlider({
        value: [20, 80],
        min: 0,
        max: 100,
        orientation: ProgressBarOrientation.Horizontal,
        style: { width: 200, height: 40 },
      }),
      { width: 240, height: 80 }
    );

    expect(ops.length).toBeGreaterThan(0);
    expect(ops.some((op) => op.op === PaintOpKind.RoundedRect)).toBe(true);
  });
});
