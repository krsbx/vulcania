import { beforeEach, describe, expect, test } from "bun:test";
import type { LayoutNode } from "@vulcania/layout";
import { WidgetType } from "@vulcania/layout";
import type { PaintContext } from "@vulcania/paint";
import { paintTextInput } from "./paint.ts";
import {
  resetTextInputEditingStates,
  writeEditingState,
} from "./state.ts";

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

  test("paints placeholder when empty", () => {
    const drawn: string[] = [];
    const ctx = {
      gpu: {
        fillRect: () => {},
        pushClip: () => {},
        popClip: () => {},
      },
      font: {
        draw: (_gpu: unknown, o: { text: string }) => {
          drawn.push(o.text);
        },
      },
      painters: {},
    } as unknown as PaintContext;

    const node: LayoutNode = {
      stableId: 2,
      widget: {
        type: WidgetType.TextInput,
        props: { value: "", placeholder: "Enter name" },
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
    expect(drawn).toEqual(["Enter name"]);
  });

  test("paints selection highlight and caret when focused with selection", () => {
    const rects: Array<{ w: number }> = [];
    const ctx = {
      gpu: {
        fillRect: (o: { w: number }) => {
          rects.push(o);
        },
        pushClip: () => {},
        popClip: () => {},
      },
      font: { draw: () => {} },
      statesOf: () => ({
        hovered: false,
        pressed: false,
        focused: true,
        checked: false,
        disabled: false,
      }),
      painters: {},
    } as unknown as PaintContext;

    writeEditingState(3, {
      value: "hello",
      caret: 4,
      anchor: 1,
      scrollX: 0,
    });

    const node: LayoutNode = {
      stableId: 3,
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
        focused: true,
        checked: false,
        disabled: false,
      }
    );
    // One rect for selection, one 1px rect for caret.
    expect(rects).toHaveLength(2);
    expect(rects[0]!.w).toBeGreaterThan(1);
    expect(rects[1]!.w).toBe(1);
  });
});
