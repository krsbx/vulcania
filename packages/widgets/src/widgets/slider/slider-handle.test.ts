import { STATES_NONE } from "@vulcania/core";
import type { PaintContext, Painter } from "@vulcania/paint";
import { describe, expect, test } from "bun:test";
import { paintSliderHandle } from "./slider-handle.ts";

describe("paintSliderHandle", () => {
  test("draws border ring then inner disc", () => {
    const rounded: Array<{ w: number; h: number; radius: number }> = [];
    const ctx: PaintContext = {
      gpu: {
        fillRoundedRect: (opts: { w: number; h: number; radius: number }) => {
          rounded.push(opts);
        },
      } as unknown as Painter,
      font: { draw: () => {} },
      statesOf: () => STATES_NONE,
      painters: new Map(),
    };

    paintSliderHandle(ctx, 10, 4, { borderWidth: 2 });
    expect(rounded).toHaveLength(2);
    expect(rounded[0]!.w).toBeGreaterThan(rounded[1]!.w);
  });
});
