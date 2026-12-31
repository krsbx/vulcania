import {
  KeyCode,
  KeyModifiers,
  MouseButton,
  type ReconcilableWidget,
} from "@vulcania/core";
import { WidgetType, type LayoutNode, type ViewStyle } from "@vulcania/layout";
import { describe, expect, test } from "bun:test";
import { KeyboardInputKind, PointerInputKind } from "./enums.ts";
import { FocusDispatcher } from "./focus.ts";

function makeNode(
  stableId: number,
  x: number,
  y: number,
  width: number,
  height: number,
  options: {
    type?: WidgetType;
    style?: ViewStyle;
    handlers?: Partial<ReconcilableWidget>;
    children?: LayoutNode[];
  } = {}
): LayoutNode {
  return {
    stableId,
    x,
    y,
    screenX: x,
    screenY: y,
    width,
    height,
    children: options.children ?? [],
    widget: {
      type: options.type ?? WidgetType.View,
      props: {},
      children: [],
      style: options.style,
      ...options.handlers,
    } as ReconcilableWidget,
  };
}

function indexOf(root: LayoutNode): Map<number, LayoutNode> {
  const map = new Map<number, LayoutNode>();
  const walk = (n: LayoutNode): void => {
    map.set(n.stableId, n);
    for (const c of n.children) walk(c);
  };
  walk(root);
  return map;
}

describe("FocusDispatcher", () => {
  test("click focuses nearest focusable ancestor and dead space blurs", () => {
    const events: string[] = [];
    const child = makeNode(3, 10, 10, 30, 20);
    const box = makeNode(2, 10, 10, 50, 40, {
      style: { focusable: true },
      handlers: {
        onFocus: (p) => events.push(`focus:${p.stableId}:${p.relatedStableId}`),
        onBlur: (p) => events.push(`blur:${p.stableId}:${p.relatedStableId}`),
      },
      children: [child],
    });
    const root = makeNode(1, 0, 0, 200, 200, { children: [box] });
    const layoutIndex = indexOf(root);
    const dispatcher = new FocusDispatcher();

    dispatcher.dispatch({
      pointerEvents: [
        { kind: PointerInputKind.Down, x: 15, y: 15, button: MouseButton.Left },
      ],
      keyboardEvents: [],
      root,
      layoutIndex,
      focusableNodes: [box],
    });
    expect(dispatcher.focusedStableId).toBe(2);
    expect(dispatcher.statesOf(box).focused).toBe(true);

    dispatcher.dispatch({
      pointerEvents: [
        {
          kind: PointerInputKind.Down,
          x: 150,
          y: 150,
          button: MouseButton.Left,
        },
      ],
      keyboardEvents: [],
      root,
      layoutIndex,
      focusableNodes: [box],
    });
    expect(dispatcher.focusedStableId).toBeNull();
    expect(events).toEqual(["focus:2:null", "blur:2:null"]);
  });

  test("Tab and Shift+Tab cycle focus and are not forwarded to onKeyDown", () => {
    let keyDownCount = 0;
    const a = makeNode(2, 0, 0, 40, 20, {
      style: { focusable: true },
      handlers: { onKeyDown: () => keyDownCount++ },
    });
    const b = makeNode(3, 50, 0, 40, 20, {
      style: { focusable: true },
      handlers: { onKeyDown: () => keyDownCount++ },
    });
    const root = makeNode(1, 0, 0, 200, 200, { children: [a, b] });
    const layoutIndex = indexOf(root);
    const focusableNodes = [a, b];
    const dispatcher = new FocusDispatcher();

    const tab = (modifiers: KeyModifiers): void => {
      dispatcher.dispatch({
        pointerEvents: [],
        keyboardEvents: [
          { kind: KeyboardInputKind.KeyDown, key: KeyCode.Tab, modifiers },
        ],
        root,
        layoutIndex,
        focusableNodes,
      });
    };

    tab(KeyModifiers.None);
    expect(dispatcher.focusedStableId).toBe(2);
    tab(KeyModifiers.None);
    expect(dispatcher.focusedStableId).toBe(3);
    tab(KeyModifiers.None);
    expect(dispatcher.focusedStableId).toBe(2);
    tab(KeyModifiers.Shift);
    expect(dispatcher.focusedStableId).toBe(3);
    expect(keyDownCount).toBe(0);
  });

  test("Enter and Space activate focused Button on fresh press only", () => {
    let clicks = 0;
    const chars: string[] = [];
    const keyUps: number[] = [];
    const btn = makeNode(2, 0, 0, 60, 30, {
      type: WidgetType.Button,
      style: { focusable: true },
      handlers: {
        onClick: () => clicks++,
        onChar: (p) => chars.push(p.text),
        onKeyUp: (p) => keyUps.push(p.key),
      },
    });
    const root = makeNode(1, 0, 0, 200, 200, { children: [btn] });
    const layoutIndex = indexOf(root);
    const dispatcher = new FocusDispatcher();

    dispatcher.focus(btn);
    dispatcher.dispatch({
      pointerEvents: [],
      keyboardEvents: [
        {
          kind: KeyboardInputKind.KeyDown,
          key: KeyCode.Enter,
          modifiers: KeyModifiers.None,
          repeat: false,
        },
        {
          kind: KeyboardInputKind.KeyDown,
          key: KeyCode.Space,
          modifiers: KeyModifiers.None,
          repeat: true,
        },
        {
          kind: KeyboardInputKind.Char,
          key: 0,
          modifiers: KeyModifiers.None,
          text: "a",
        },
        {
          kind: KeyboardInputKind.KeyUp,
          key: KeyCode.Enter,
          modifiers: KeyModifiers.None,
        },
      ],
      root,
      layoutIndex,
      focusableNodes: [btn],
    });

    expect(clicks).toBe(1);
    expect(chars).toEqual(["a"]);
    expect(keyUps).toEqual([KeyCode.Enter]);
  });

  test("programmatic blur and reset clear focus", () => {
    let blurred = 0;
    const btn = makeNode(2, 0, 0, 60, 30, {
      style: { focusable: true },
      handlers: { onBlur: () => blurred++ },
    });
    const root = makeNode(1, 0, 0, 200, 200, { children: [btn] });
    const layoutIndex = indexOf(root);
    const dispatcher = new FocusDispatcher();

    dispatcher.focus(2);
    dispatcher.dispatch({
      pointerEvents: [],
      keyboardEvents: [],
      root,
      layoutIndex,
      focusableNodes: [btn],
    });
    expect(dispatcher.focusedStableId).toBe(2);

    dispatcher.blur();
    dispatcher.dispatch({
      pointerEvents: [],
      keyboardEvents: [],
      root,
      layoutIndex,
      focusableNodes: [btn],
    });
    expect(dispatcher.focusedStableId).toBeNull();
    expect(blurred).toBe(1);

    dispatcher.focus(2);
    dispatcher.reset();
    dispatcher.dispatch({
      pointerEvents: [],
      keyboardEvents: [],
      root,
      layoutIndex,
      focusableNodes: [btn],
    });
    expect(dispatcher.focusedStableId).toBeNull();
  });

  test("blurs focused node when it becomes non-focusable", () => {
    let blurred = 0;
    const btn = makeNode(2, 0, 0, 60, 30, {
      style: { focusable: true },
      handlers: { onBlur: () => blurred++ },
    });
    const root = makeNode(1, 0, 0, 200, 200, { children: [btn] });
    const layoutIndex = indexOf(root);
    const dispatcher = new FocusDispatcher();

    dispatcher.focus(2);
    dispatcher.dispatch({
      pointerEvents: [],
      keyboardEvents: [],
      root,
      layoutIndex,
      focusableNodes: [btn],
    });
    expect(dispatcher.focusedStableId).toBe(2);

    btn.widget.style = { focusable: false };
    dispatcher.dispatch({
      pointerEvents: [],
      keyboardEvents: [],
      root,
      layoutIndex,
      focusableNodes: [],
    });
    expect(dispatcher.focusedStableId).toBeNull();
    expect(blurred).toBe(1);
  });

  test("findPath backtracks across non-matching sibling branch", () => {
    const first = makeNode(2, 0, 0, 50, 50);
    const second = makeNode(3, 60, 0, 50, 50, {
      style: { focusable: true },
    });
    const root = makeNode(1, 0, 0, 200, 200, { children: [first, second] });
    const layoutIndex = indexOf(root);
    const dispatcher = new FocusDispatcher();

    dispatcher.dispatch({
      pointerEvents: [
        { kind: PointerInputKind.Down, x: 70, y: 10, button: MouseButton.Left },
      ],
      keyboardEvents: [],
      root,
      layoutIndex,
      focusableNodes: [second],
    });
    expect(dispatcher.focusedStableId).toBe(3);
  });
});
