import { describe, expect, test } from "bun:test";
import { PaintOpKind, renderHeadless } from "../../harness.ts";
import { Radio } from "../radio.ts";

describe("paintRadio", () => {
  test("unchecked paints no dot; checked paints centered dot at dotSize", () => {
    const unchecked = renderHeadless(
      Radio({ value: "a", selected: false, style: { width: 20, height: 20 } }),
      { width: 40, height: 40 }
    );
    const checked = renderHeadless(
      Radio({
        value: "a",
        selected: true,
        dotSize: 0.5,
        style: { width: 20, height: 20 },
      }),
      { width: 40, height: 40 }
    );

    expect(checked.ops.length).toBeGreaterThan(unchecked.ops.length);
    const dot = checked.ops
      .filter((op) => op.op === PaintOpKind.RoundedRect)
      .at(-1)!;
    if (dot.op !== PaintOpKind.RoundedRect) {
      throw new Error("expected rounded rect dot");
    }
    expect(dot.w).toBe(10);
    expect(dot.h).toBe(10);
    expect(dot.x).toBe(5);
    expect(dot.y).toBe(5);
    expect(dot.radius).toBe(5);
  });
});
