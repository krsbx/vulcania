import { STATES_NONE } from "@vulcania/core";
import {
  type LayoutNode,
  ProgressValueType,
  TextAlign,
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

  test("paintLabel aligns unwrapped and wrapped text across left, center, and right", () => {
    const drawn: Array<{ x: number; y: number; text: string }> = [];
    const ctx: PaintContext = {
      gpu: {} as Painter,
      font: {
        draw: (_gpu, opts) => {
          drawn.push({ x: opts.x, y: opts.y, text: opts.text });
        },
        measure: (t) => ({ width: t.length * 10, height: 16 }),
      },
      statesOf: () => STATES_NONE,
      painters: new Map(),
    };

    const node: LayoutNode = {
      stableId: 2,
      widget: { type: WidgetType.Label, props: { text: "hi" } },
      x: 0,
      y: 0,
      screenX: 10,
      screenY: 20,
      width: 100,
      height: 40,
      children: [],
    };

    paintLabel(
      ctx,
      node,
      { textAlign: TextAlign.Left } as unknown as Parameters<typeof paintLabel>[2],
      STATES_NONE
    );
    paintLabel(
      ctx,
      node,
      { textAlign: TextAlign.Center } as unknown as Parameters<typeof paintLabel>[2],
      STATES_NONE
    );
    paintLabel(
      ctx,
      node,
      { textAlign: TextAlign.Right } as unknown as Parameters<typeof paintLabel>[2],
      STATES_NONE
    );

    expect(drawn).toEqual([
      { x: 10, y: 20, text: "hi" },
      { x: 50, y: 20, text: "hi" },
      { x: 90, y: 20, text: "hi" },
    ]);

    drawn.length = 0;
    const wrapped: LayoutNode = {
      ...node,
      textLayout: { lines: ["ab", "c"], lineAdvance: 18 },
    };
    paintLabel(
      ctx,
      wrapped,
      { textAlign: TextAlign.Center } as unknown as Parameters<typeof paintLabel>[2],
      STATES_NONE
    );
    expect(drawn).toEqual([
      { x: 50, y: 20, text: "ab" },
      { x: 55, y: 38, text: "c" },
    ]);
  });
});
