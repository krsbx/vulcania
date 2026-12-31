import {
  KeyCode,
  KeyModifiers,
  type KeyPayload,
  type PointerPayload,
} from "@vulcania/core";
import type { LayoutNode } from "@vulcania/layout";
import { beforeEach, describe, expect, test } from "bun:test";
import { textInputClipboard } from "../text-input/state.ts";
import {
  editingStateOf,
  resetTextAreaEditingStates,
  TextArea,
} from "./index.ts";

function makeNode(widget: ReturnType<typeof TextArea>): LayoutNode {
  return {
    stableId: 10,
    widget,
    x: 0,
    y: 0,
    screenX: 0,
    screenY: 0,
    width: 200,
    height: 100,
    children: [],
  };
}

function makeKey(
  node: LayoutNode,
  key: KeyCode,
  modifiers: KeyModifiers = KeyModifiers.None
): KeyPayload {
  return {
    key,
    modifiers,
    repeat: false,
    node,
    stableId: node.stableId,
  };
}

function makePointer(
  node: LayoutNode,
  x: number,
  y: number,
  captured = false
): PointerPayload {
  return {
    x,
    y,
    button: 1,
    count: 1,
    captured,
    node,
    stableId: node.stableId,
    capturePointer: () => {},
  };
}

describe("TextArea widget handlers", () => {
  beforeEach(() => {
    resetTextAreaEditingStates();
  });

  test("handles typing, navigation, clipboard shortcuts, pointer drag, and unmount", () => {
    const changes: string[] = [];
    let unmounted = false;
    const widget = TextArea({
      defaultValue: "hello",
      onChange: (v) => {
        changes.push(v);
      },
      onUnmount: () => {
        unmounted = true;
      },
    });
    const node = makeNode(widget);

    // Trigger typing and Enter
    widget.onChar?.({
      text: "!",
      node,
      stableId: node.stableId,
    });
    widget.onKeyDown?.(makeKey(node, KeyCode.Enter));
    widget.onKeyDown?.(makeKey(node, KeyCode.Backspace));
    widget.onKeyDown?.(makeKey(node, KeyCode.Delete));
    widget.onKeyDown?.(makeKey(node, KeyCode.Left));
    widget.onKeyDown?.(makeKey(node, KeyCode.Right));
    widget.onKeyDown?.(makeKey(node, KeyCode.Up));
    widget.onKeyDown?.(makeKey(node, KeyCode.Down));
    widget.onKeyDown?.(makeKey(node, KeyCode.Home));
    widget.onKeyDown?.(makeKey(node, KeyCode.End));
    widget.onKeyDown?.(makeKey(node, KeyCode.Space));

    // Select all, copy, paste, cut
    const prevGet = textInputClipboard.get;
    const prevSet = textInputClipboard.set;
    let clip = "";
    try {
      textInputClipboard.get = () => clip;
      textInputClipboard.set = (t: string) => {
        clip = t;
      };
      widget.onKeyDown?.(makeKey(node, KeyCode.A, KeyModifiers.Control));
      widget.onKeyDown?.(makeKey(node, KeyCode.C, KeyModifiers.Control));
      expect(clip).toBe("hello!");
      widget.onKeyDown?.(makeKey(node, KeyCode.X, KeyModifiers.Control));
      widget.onKeyDown?.(makeKey(node, KeyCode.V, KeyModifiers.Control));
    } finally {
      textInputClipboard.get = prevGet;
      textInputClipboard.set = prevSet;
    }

    // Pointer down + drag move
    widget.onPointerDown?.(makePointer(node, 20, 12, false));
    widget.onPointerMove?.(makePointer(node, 40, 12, true));
    widget.onPointerMove?.(makePointer(node, 50, 12, false));

    expect(changes.length).toBeGreaterThan(0);

    // Unmount clears editing state and calls user hook
    widget.onUnmount?.({ widget, stableId: node.stableId });
    expect(unmounted).toBe(true);
    expect(editingStateOf(node.stableId, { defaultValue: "reset" }).value).toBe(
      "reset"
    );
  });

  test("disabled TextArea ignores edits and pointer events", () => {
    const changes: string[] = [];
    const widget = TextArea({
      defaultValue: "locked",
      disabled: true,
      onChange: (v) => {
        changes.push(v);
      },
    });
    const node = makeNode(widget);

    widget.onChar?.({ text: "x", node, stableId: node.stableId });
    widget.onKeyDown?.(makeKey(node, KeyCode.Backspace));
    widget.onPointerDown?.(makePointer(node, 10, 10));
    widget.onPointerMove?.(makePointer(node, 20, 10, true));

    expect(changes).toEqual([]);
  });
});
