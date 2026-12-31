import { describe, expect, test } from "bun:test";
import type { LayoutNode } from "@vulcania/layout";
import { WidgetType } from "@vulcania/layout";
import type { PaintContext } from "@vulcania/paint";
import { paintCircularProgress } from "./circular.ts";

describe("paintCircularProgress", () => {
  test("paints buffer ring when buffer > min", () => {
    let rings = 0;
    const ctx = {
      gpu: {
        fillRect: () => {},
        fillRoundedRect: () => {},
        strokeRoundedRect: () => {},
        fillArc: () => {},
        fillRing: () => {
          rings++;
        },
        fillTriangles: () => {},
      },
      font: { draw: () => {} },
      painters: {},
    } as unknown as PaintContext;

    const node: LayoutNode = {
      stableId: 1,
      widget: {
        type: WidgetType.CircularProgress,
        props: {
          value: 25,
          buffer: 60,
          min: 0,
          max: 100,
          thickness: 0.2,
        },
      },
      x: 0,
      y: 0,
      screenX: 0,
      screenY: 0,
      width: 100,
      height: 100,
      children: [],
    };

    paintCircularProgress(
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
    expect(rings).toBe(2);
  });
});
