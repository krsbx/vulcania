import { AnimationManager } from "@vulcania/animation";
import { STATES_NONE } from "@vulcania/core";
import {
  CircularProgressDirection,
  type LayoutNode,
  ProgressBarOrientation,
  ProgressDirection,
  WidgetType,
} from "@vulcania/layout";
import type { PaintContext, Painter } from "@vulcania/paint";
import { describe, expect, test } from "bun:test";
import {
  paintIndeterminateBar,
  paintIndeterminateCircular,
} from "./indeterminate.ts";

describe("progress/paint/indeterminate", () => {
  test("paintIndeterminateBar handles vertical backward and skips zero visible size", () => {
    const rects: Array<{ x: number; y: number; w: number; h: number }> = [];
    const manager = new AnimationManager();
    manager.tick(0);

    const ctx: PaintContext = {
      gpu: {
        fillRect: (opts: { x: number; y: number; w: number; h: number }) => {
          rects.push(opts);
        },
      } as unknown as Painter,
      font: { draw: () => {} },
      statesOf: () => STATES_NONE,
      painters: new Map(),
      animationManager: manager,
    };

    const node: LayoutNode = {
      stableId: 1,
      widget: {
        type: WidgetType.ProgressBar,
        props: {
          orientation: ProgressBarOrientation.Vertical,
          direction: ProgressDirection.Backward,
        },
      },
      x: 0,
      y: 0,
      screenX: 0,
      screenY: 0,
      width: 6,
      height: 100,
      children: [],
    };

    paintIndeterminateBar(ctx, node);
    expect(rects).toHaveLength(0);

    manager.tick(750);
    paintIndeterminateBar(ctx, node);
    expect(rects).toHaveLength(1);
    expect(rects[0]!.w).toBe(6);
    expect(rects[0]!.h).toBeGreaterThan(0);

    const forwardNode: LayoutNode = {
      ...node,
      widget: {
        type: WidgetType.ProgressBar,
        props: {
          orientation: ProgressBarOrientation.Horizontal,
          direction: ProgressDirection.Forward,
        },
      },
      width: 100,
      height: 6,
    };
    paintIndeterminateBar(ctx, forwardNode);
    expect(rects).toHaveLength(2);
    expect(rects[1]!.w).toBeGreaterThan(0);
    expect(rects[1]!.h).toBe(6);
  });

  test("paintIndeterminateCircular sweeps negatively for counter-clockwise", () => {
    const rings: Array<{ startAngle: number; endAngle: number }> = [];
    const ctx: PaintContext = {
      gpu: {
        fillRing: (opts: { startAngle: number; endAngle: number }) => {
          rings.push(opts);
        },
      } as unknown as Painter,
      font: { draw: () => {} },
      statesOf: () => STATES_NONE,
      painters: new Map(),
    };

    const node: LayoutNode = {
      stableId: 1,
      widget: {
        type: WidgetType.CircularProgress,
        props: {
          direction: CircularProgressDirection.CounterClockwise,
          startAngle: 0,
          thickness: 0.2,
        },
      },
      x: 0,
      y: 0,
      screenX: 0,
      screenY: 0,
      width: 40,
      height: 40,
      children: [],
    };

    paintIndeterminateCircular(ctx, node);
    expect(rings).toHaveLength(1);
    expect(rings[0]!.endAngle).toBeLessThan(rings[0]!.startAngle);
  });
});
