import { STATES_NONE } from "@vulcania/core";
import {
  type LayoutNode,
  ProgressValueType,
  WidgetType,
} from "@vulcania/layout";
import type { PaintContext, Painter } from "@vulcania/paint";
import { describe, expect, test } from "bun:test";
import { formatValueLabel, paintLabel } from "./paint.ts";

describe("label/paint", () => {
  test("paintLabel is a no-op when text prop is not a string", () => {
    let draws = 0;
    const ctx: PaintContext = {
      gpu: {} as Painter,
      font: {
        draw: () => {
          draws++;
        },
      },
      statesOf: () => STATES_NONE,
      painters: new Map(),
    };
    const node: LayoutNode = {
      stableId: 1,
      widget: { type: WidgetType.Label, props: { text: 123 } },
      x: 0,
      y: 0,
      screenX: 0,
      screenY: 0,
      width: 100,
      height: 20,
      children: [],
    };

    paintLabel(ctx, node, {}, STATES_NONE);
    expect(draws).toBe(0);
  });

  test("formatValueLabel handles missing inputs, zero span, Percent, and Fraction", () => {
    expect(formatValueLabel({ value: 50 })).toBeNull();
    expect(
      formatValueLabel({ format: ProgressValueType.Percent })
    ).toBeNull();
    expect(
      formatValueLabel({
        value: 5,
        min: 5,
        max: 5,
        format: ProgressValueType.Percent,
      })
    ).toBe("0%");
    expect(
      formatValueLabel({
        value: 3,
        min: 0,
        max: 10,
        format: ProgressValueType.Fraction,
      })
    ).toBe("3/10");
  });
});
