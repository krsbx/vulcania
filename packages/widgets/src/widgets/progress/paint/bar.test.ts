import { describe, expect, test } from "bun:test";
import type { LayoutNode } from "@vulcania/layout";
import { WidgetType } from "@vulcania/layout";
import type { PaintContext } from "@vulcania/paint";
import { paintProgressBar } from "./bar.ts";

describe("paintProgressBar", () => {
  test("paints stepped buffer fill when buffer > min and steps > 1", () => {
    let rects = 0;
    const ctx = {
      gpu: {
        fillRect: () => {
          rects++;
        },
        fillRoundedRect: () => {
          rects++;
        },
        strokeRoundedRect: () => {},
        fillArc: () => {},
        fillRing: () => {},
        fillTriangles: () => {},
      },
      font: { draw: () => {} },
      painters: {},
    } as unknown as PaintContext;

    const node: LayoutNode = {
      stableId: 1,
      widget: {
        type: WidgetType.ProgressBar,
        props: {
          value: 25,
          buffer: 75,
          min: 0,
          max: 100,
          steps: 4,
          stepGap: 2,
          fillStyle: { backgroundColor: "#00ff00" },
        },
      },
      x: 0,
      y: 0,
      screenX: 0,
      screenY: 0,
      width: 200,
      height: 20,
      children: [],
    };

    paintProgressBar(
      ctx,
      node,
      {},
      {
        hovered: false,
        pressed: false,
        focused: false,
        checked: false,
        disabled: false,
      }
    );
    expect(rects).toBeGreaterThanOrEqual(4);
  });
});
