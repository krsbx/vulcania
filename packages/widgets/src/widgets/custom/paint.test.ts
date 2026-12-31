import { describe, expect, test } from "bun:test";
import type { LayoutNode, ViewStyle } from "@vulcania/layout";
import type { InteractionStates, PaintContext, Painter } from "@vulcania/paint";
import { Custom, type CustomPaintOptions } from "../custom.ts";
import { paintCustom } from "./paint.ts";

const NO_STATES: InteractionStates = {
  hovered: false,
  pressed: false,
  focused: false,
  disabled: false,
  checked: false,
};

describe("paintCustom", () => {
  test("forwards gpu, screen rect, style, states, ctx, and node to props.paint", () => {
    let received: CustomPaintOptions | undefined;
    const widget = Custom({
      paint: (options) => {
        received = options;
      },
    });
    const node: LayoutNode = {
      widget,
      stableId: 7,
      x: 5,
      y: 6,
      screenX: 10,
      screenY: 20,
      width: 100,
      height: 50,
      children: [],
    };
    const gpu = {} as Painter;
    const ctx: PaintContext = {
      gpu,
      font: { draw: () => {} },
      painters: new Map(),
    };
    const style: ViewStyle = { backgroundColor: "#ff0000" };

    paintCustom(ctx, node, style, NO_STATES);

    expect(received).toBeDefined();
    expect(received?.gpu).toBe(gpu);
    expect(received?.x).toBe(10);
    expect(received?.y).toBe(20);
    expect(received?.width).toBe(100);
    expect(received?.height).toBe(50);
    expect(received?.style).toBe(style);
    expect(received?.states).toBe(NO_STATES);
    expect(received?.ctx).toBe(ctx);
    expect(received?.node).toBe(node);
  });

  test("is a no-op when props.paint is omitted", () => {
    const widget = Custom({});
    const node: LayoutNode = {
      widget,
      stableId: 8,
      x: 0,
      y: 0,
      screenX: 0,
      screenY: 0,
      width: 10,
      height: 10,
      children: [],
    };
    const ctx: PaintContext = {
      gpu: {} as Painter,
      font: { draw: () => {} },
      painters: new Map(),
    };

    expect(() => paintCustom(ctx, node, {}, NO_STATES)).not.toThrow();
  });
});
