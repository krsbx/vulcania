import { describe, expect, test } from "bun:test";
import { PaintOpKind, renderHeadless } from "../../harness.ts";
import { Toggle } from "../toggle.ts";

describe("paintToggle", () => {
  test("checked knob shifts to right half of track; unchecked sits on left", () => {
    const off = renderHeadless(
      Toggle({ checked: false, style: { width: 48, height: 24 } }),
      { width: 80, height: 40 }
    );
    const on = renderHeadless(
      Toggle({ checked: true, style: { width: 48, height: 24 } }),
      { width: 80, height: 40 }
    );

    const offKnob = off.ops
      .filter((op) => op.op === PaintOpKind.RoundedRect)
      .at(-1)!;
    const onKnob = on.ops
      .filter((op) => op.op === PaintOpKind.RoundedRect)
      .at(-1)!;

    if (
      offKnob.op !== PaintOpKind.RoundedRect ||
      onKnob.op !== PaintOpKind.RoundedRect
    ) {
      throw new Error("expected rounded rect knobs");
    }

    expect(offKnob.x).toBe(1);
    expect(onKnob.x).toBe(24);
    expect(onKnob.w).toBe(23);
    expect(onKnob.h).toBe(22);
    expect(onKnob.radius).toBe(11);
  });
});
