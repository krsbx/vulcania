import { describe, expect, test } from "bun:test";
import type { LayoutNode } from "@vulcania/layout";
import { ProgressType, WidgetType } from "@vulcania/layout";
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

  test("paints pie arc when thickness >= 1 and delegates when indeterminate", () => {
    let arcs = 0;
    let rings = 0;
    const ctx = {
      gpu: {
        fillRect: () => {},
        fillRoundedRect: () => {},
        strokeRoundedRect: () => {},
        fillArc: () => {
          arcs++;
        },
        fillRing: () => {
          rings++;
        },
        fillTriangles: () => {},
      },
      font: { draw: () => {} },
      painters: {},
    } as unknown as PaintContext;

    const pieNode: LayoutNode = {
      stableId: 2,
      widget: {
        type: WidgetType.CircularProgress,
        props: { value: 50, min: 0, max: 100, thickness: 1 },
      },
      x: 0,
      y: 0,
      screenX: 0,
      screenY: 0,
      width: 100,
      height: 100,
      children: [],
    };
    const states = {
      hovered: false,
      pressed: false,
      focused: false,
      checked: false,
      disabled: false,
    };
    paintCircularProgress(ctx, pieNode, {}, states);
    expect(arcs).toBe(1);

    const indetNode: LayoutNode = {
      ...pieNode,
      stableId: 3,
      widget: {
        type: WidgetType.CircularProgress,
        props: { type: ProgressType.Indeterminate },
      },
    };
    paintCircularProgress(ctx, indetNode, {}, states);
    expect(rings).toBe(1);
  });
});
