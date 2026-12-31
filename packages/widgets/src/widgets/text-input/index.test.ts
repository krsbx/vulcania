import {
  KeyCode,
  KeyModifiers,
  type KeyPayload,
  type PointerPayload,
} from "@vulcania/core";
import type { LayoutNode } from "@vulcania/layout";
import { beforeEach, describe, expect, test } from "bun:test";
import { TextInput } from "./index.ts";
import {
  editingStateOf,
  resetTextInputEditingStates,
  textInputClipboard,
} from "./state.ts";

function makeNode(widget: ReturnType<typeof TextInput>): LayoutNode {
  return {
    stableId: 20,
    widget,
    x: 0,
    y: 0,
    screenX: 0,
    screenY: 0,
    width: 160,
    height: 32,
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

describe("TextInput widget handlers", () => {
  beforeEach(() => {
    resetTextInputEditingStates();
  });

  test("handles typing, keyUp, navigation, clipboard shortcuts, pointer drag, and unmount", () => {
    const changes: string[] = [];
    let keyUpFired = false;
    let unmounted = false;

    const widget = TextInput({
      defaultValue: "abc",
      onChange: (v) => {
        changes.push(v);
      },
      onKeyUp: () => {
        keyUpFired = true;
      },
      onUnmount: () => {
        unmounted = true;
      },
    });
    const node = makeNode(widget);

    widget.onChar?.({ text: "d", node, stableId: node.stableId });
    widget.onKeyUp?.(makeKey(node, KeyCode.A));
    expect(keyUpFired).toBe(true);

    widget.onKeyDown?.(makeKey(node, KeyCode.Backspace));
    widget.onKeyDown?.(makeKey(node, KeyCode.Delete));
    widget.onKeyDown?.(makeKey(node, KeyCode.Left));
    widget.onKeyDown?.(makeKey(node, KeyCode.Right));
    widget.onKeyDown?.(makeKey(node, KeyCode.Home));
    widget.onKeyDown?.(makeKey(node, KeyCode.End));
    widget.onKeyDown?.(makeKey(node, KeyCode.Space));

    const prevGet = textInputClipboard.get;
    const prevSet = textInputClipboard.set;
    let clip = "";
    try {
      textInputClipboard.get = () => clip;
      textInputClipboard.set = (t: string) => {
        clip = t;
      };
      widget.onKeyDown?.(makeKey(node, KeyCode.A, KeyModifiers.Control));
      widget.onKeyDown?.(makeKey(node, KeyCode.X, KeyModifiers.Control));
      expect(clip).toBe("abc");
      widget.onKeyDown?.(makeKey(node, KeyCode.V, KeyModifiers.Control));
    } finally {
      textInputClipboard.get = prevGet;
      textInputClipboard.set = prevSet;
    }

    widget.onPointerDown?.(makePointer(node, 16, 16, false));
    widget.onPointerMove?.(makePointer(node, 32, 16, true));
    widget.onPointerMove?.(makePointer(node, 48, 16, false));

    expect(changes.length).toBeGreaterThan(0);

    widget.onUnmount?.({ widget, stableId: node.stableId });
    expect(unmounted).toBe(true);
    expect(editingStateOf(node.stableId, { defaultValue: "new" }).value).toBe(
      "new"
    );
  });

  test("disabled TextInput ignores edits and pointer events", () => {
    const changes: string[] = [];
    const widget = TextInput({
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
