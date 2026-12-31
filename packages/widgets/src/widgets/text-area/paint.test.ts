import { beforeEach, describe, expect, test } from "bun:test";
import type { LayoutNode } from "@vulcania/layout";
import { WidgetType } from "@vulcania/layout";
import type { PaintContext } from "@vulcania/paint";
import { paintTextArea } from "./paint.ts";
import { resetTextAreaEditingStates } from "./state.ts";

describe("paintTextArea", () => {
  beforeEach(() => {
    resetTextAreaEditingStates();
  });

  test("pushes and pops clip around text area painting", () => {
    const clips: string[] = [];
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
        type: WidgetType.TextArea,
        props: { value: "hello" },
      },
      x: 0,
      y: 0,
      screenX: 0,
      screenY: 0,
      width: 120,
      height: 60,
      children: [],
    };

    paintTextArea(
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
    expect(clips).toEqual(["push", "pop"]);
  });
});
