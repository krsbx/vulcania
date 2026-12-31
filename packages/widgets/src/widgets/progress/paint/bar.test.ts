import { describe, expect, test } from "bun:test";
import type { LayoutNode } from "@vulcania/layout";
import { ProgressType, WidgetType } from "@vulcania/layout";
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

  test("paints continuous buffer and main fill with colorStops", () => {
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
      stableId: 2,
      widget: {
        type: WidgetType.ProgressBar,
        props: {
          value: 40,
          buffer: 70,
          min: 0,
          max: 100,
          colorStops: [
            { stop: 0, color: "#ff0000" },
            { stop: 1, color: "#00ff00" },
          ],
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
    expect(rects).toBe(2);

    const plainNode: LayoutNode = {
      ...node,
      stableId: 4,
      widget: {
        type: WidgetType.ProgressBar,
        props: { value: 40, min: 0, max: 100 },
      },
    };
    paintProgressBar(
      ctx,
      plainNode,
      {},
      {
        hovered: false,
        pressed: false,
        focused: false,
        checked: false,
        disabled: false,
      }
    );
    expect(rects).toBe(3);
  });

  test("delegates to indeterminate painter when type is indeterminate", () => {
    let rects = 0;
    const ctx = {
      gpu: {
        fillRect: () => {
          rects++;
        },
        fillRoundedRect: () => {},
        strokeRoundedRect: () => {},
        fillArc: () => {},
        fillRing: () => {},
        fillTriangles: () => {},
      },
      font: { draw: () => {} },
      painters: {},
    } as unknown as PaintContext;

    const node: LayoutNode = {
      stableId: 3,
      widget: {
        type: WidgetType.ProgressBar,
        props: { type: ProgressType.Indeterminate },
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
    expect(rects).toBe(1);
  });
});
