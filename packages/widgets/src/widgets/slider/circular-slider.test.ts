import { describe, expect, test } from "bun:test";
import { CircularProgressDirection, type LayoutNode } from "@vulcania/layout";
import type { InteractionStates, PaintContext, Painter } from "@vulcania/paint";
import { CircularSlider } from "../circular-slider.ts";
import { paintCircularSlider } from "./circular-slider.ts";

const NO_STATES: InteractionStates = {
  hovered: false,
  pressed: false,
  focused: false,
  disabled: false,
  checked: false,
};

interface RingCall {
  cx: number;
  cy: number;
  innerRadius?: number;
  radius: number;
  startAngle: number;
  endAngle: number;
}

describe("paintCircularSlider", () => {
  test("draws track ring, filled ring, handle discs, and percent label", () => {
    const rings: RingCall[] = [];
    let roundedRects = 0;
    const drawnTexts: string[] = [];

    const gpu = {
      fillRing: (opts: RingCall): void => {
        rings.push(opts);
      },
      fillRoundedRect: (): void => {
        roundedRects += 1;
      },
    } as unknown as Painter;

    const ctx: PaintContext = {
      gpu,
      font: {
        draw: (_g, opts) => {
          drawnTexts.push(opts.text);
        },
        measure: (text) => ({ width: text.length * 8, height: 14 }),
      },
      painters: new Map(),
    };

    const widget = CircularSlider({
      value: 25,
      min: 0,
      max: 100,
      size: 100,
      thickness: 0.2,
      startAngle: 0,
      sweep: Math.PI * 2,
      direction: CircularProgressDirection.CounterClockwise,
      label: "25%",
      showValue: true,
    });

    const node: LayoutNode = {
      widget,
      stableId: 1,
      x: 0,
      y: 0,
      screenX: 10,
      screenY: 20,
      width: 100,
      height: 100,
      children: [],
    };

    paintCircularSlider(ctx, node, {}, NO_STATES);

    expect(rings).toHaveLength(2);
    expect(rings[0]).toMatchObject({
      cx: 60,
      cy: 70,
      radius: 50,
      innerRadius: 40,
      startAngle: 0,
      endAngle: -Math.PI * 2,
    });
    expect(rings[1]).toMatchObject({
      cx: 60,
      cy: 70,
      radius: 50,
      innerRadius: 40,
      startAngle: 0,
      endAngle: -Math.PI / 2,
    });
    expect(roundedRects).toBe(2);
    expect(drawnTexts).toEqual(["25%"]);
  });
});
