import { beforeEach, describe, expect, test } from "bun:test";
import type { LayoutNode } from "@vulcania/layout";
import { WidgetType } from "@vulcania/layout";
import type { PaintContext } from "@vulcania/paint";
import { paintTextInput } from "./paint.ts";
import { resetTextInputEditingStates } from "./state.ts";

describe("paintTextInput", () => {
  beforeEach(() => {
    resetTextInputEditingStates();
  });

  test("pushes and pops clip around text input painting", () => {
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
        type: WidgetType.TextInput,
        props: { value: "hello" },
      },
      x: 0,
      y: 0,
      screenX: 0,
      screenY: 0,
      width: 120,
      height: 32,
      children: [],
    };

    paintTextInput(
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
