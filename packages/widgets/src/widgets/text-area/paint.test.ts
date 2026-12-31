import { beforeEach, describe, expect, test } from "bun:test";
import type { LayoutNode } from "@vulcania/layout";
import { WidgetType } from "@vulcania/layout";
import type { PaintContext } from "@vulcania/paint";
import { paintTextArea } from "./paint.ts";
import {
  resetTextAreaEditingStates,
  writeEditingState,
} from "./state.ts";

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
        type: WidgetType.TextArea,
        props: { value: "", placeholder: "Type here..." },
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
    expect(drawn).toEqual(["Type here..."]);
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
      value: "hello world",
      caret: 5,
      anchor: 1,
      scrollY: 0,
      goalColumn: null,
    });

    const node: LayoutNode = {
      stableId: 3,
      widget: {
        type: WidgetType.TextArea,
        props: { value: "hello world" },
      },
      x: 0,
      y: 0,
      screenX: 0,
      screenY: 0,
      width: 160,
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
