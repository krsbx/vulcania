import { describe, expect, test } from "bun:test";
import { PaintOpKind, renderHeadless } from "../../harness.ts";
import { Checkbox } from "../checkbox.ts";

describe("paintCheckbox", () => {
  test("unchecked paints no tick; checked paints centered tick at tickSize", () => {
    const unchecked = renderHeadless(
      Checkbox({ checked: false, style: { width: 20, height: 20 } }),
      { width: 40, height: 40 }
    );
    const checked = renderHeadless(
      Checkbox({
        checked: true,
        tickSize: 0.4,
        style: { width: 20, height: 20 },
      }),
      { width: 40, height: 40 }
    );

    const uncheckedRects = unchecked.ops.filter(
      (op) => op.op === PaintOpKind.RoundedRect || op.op === PaintOpKind.Rect
    );
    const checkedRects = checked.ops.filter(
      (op) => op.op === PaintOpKind.RoundedRect || op.op === PaintOpKind.Rect
    );

    expect(checkedRects.length).toBeGreaterThan(uncheckedRects.length);
    const tick = checkedRects[checkedRects.length - 1]!;
    if (tick.op === PaintOpKind.Rect || tick.op === PaintOpKind.RoundedRect) {
      expect(tick.w).toBeCloseTo(8, 5);
      expect(tick.h).toBeCloseTo(8, 5);
      expect(tick.x).toBeCloseTo(6, 5);
      expect(tick.y).toBeCloseTo(6, 5);
    }
  });
});
