import { describe, expect, test } from "bun:test";
import type { LayoutNode } from "@vulcania/layout";
import { WidgetType } from "@vulcania/layout";
import type { PaintContext } from "@vulcania/paint";
import { paintCanvas } from "./paint.ts";

describe("paintCanvas", () => {
  test("pushes and pops clip around canvas draw callback", () => {
    const clips: string[] = [];
    let drew = false;

    const ctx = {
      gpu: {
        fillRect: () => {},
        fillRoundedRect: () => {},
        strokeRoundedRect: () => {},
        fillArc: () => {},
        fillRing: () => {},
        fillTriangles: () => {},
        pushClip: () => {
          clips.push("push");
        },
        popClip: () => {
          clips.push("pop");
        },
      },
      font: { draw: () => {} },
      painters: {},
    } as unknown as PaintContext;

    const node: LayoutNode = {
      stableId: 1,
      widget: {
        type: WidgetType.Canvas,
        props: {
          draw: () => {
            drew = true;
          },
        },
      },
      x: 0,
      y: 0,
      screenX: 10,
      screenY: 20,
      width: 100,
      height: 80,
      children: [],
    };

    paintCanvas(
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
    expect(drew).toBe(true);
    expect(clips).toEqual(["push", "pop"]);
  });
});
