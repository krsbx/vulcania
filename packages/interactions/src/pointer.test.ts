import {
  MouseButton,
  StateStore,
  type ReconcilableWidget,
} from "@vulcania/core";
import { WidgetType, type LayoutNode } from "@vulcania/layout";
import { describe, expect, test } from "bun:test";
import { PointerInputKind } from "./enums.ts";
import { PointerDispatcher } from "./pointer.ts";

function makeNode(
  stableId: number,
  x: number,
  y: number,
  width: number,
  height: number,
  handlers: Partial<ReconcilableWidget> = {},
  children: LayoutNode[] = []
): LayoutNode {
  return {
    stableId,
    x,
    y,
    screenX: x,
    screenY: y,
    width,
    height,
    children,
    widget: {
      type: WidgetType.View,
      props: {},
      children: [],
      ...handlers,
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

describe("PointerDispatcher", () => {
  test("fires enter/leave and updates statesOf hover flag", () => {
    const events: string[] = [];
    const btn = makeNode(2, 10, 10, 50, 30, {
      onPointerEnter: () => events.push("enter"),
      onPointerLeave: () => events.push("leave"),
      onPointerMove: () => events.push("move"),
    });
    const root = makeNode(1, 0, 0, 200, 200, {}, [btn]);
    const layoutIndex = indexOf(root);
    const dispatcher = new PointerDispatcher();

    dispatcher.dispatch({
      events: [{ kind: PointerInputKind.Move, x: 20, y: 20 }],
      root,
      layoutIndex,
    });
    expect(dispatcher.hoveredStableId).toBe(2);
    expect(dispatcher.statesOf(btn).hovered).toBe(true);
    expect(events).toEqual(["enter", "move"]);

    dispatcher.dispatch({
      events: [{ kind: PointerInputKind.Move, x: 150, y: 150 }],
      root,
      layoutIndex,
    });
    expect(dispatcher.hoveredStableId).toBe(1);
    expect(dispatcher.statesOf(btn).hovered).toBe(false);
    expect(events).toEqual(["enter", "move", "leave"]);
  });

  test("down and up on same widget fires click with incrementing count", () => {
    const counts: number[] = [];
    const store = new StateStore();
    let seenStore: StateStore | undefined;
    const btn = makeNode(2, 0, 0, 100, 50, {
      onClick: (p) => {
        counts.push(p.count);
        seenStore = p.stateStore;
      },
    });
    const root = makeNode(1, 0, 0, 200, 200, {}, [btn]);
    const layoutIndex = indexOf(root);
    const dispatcher = new PointerDispatcher();

    dispatcher.dispatch({
      events: [
        { kind: PointerInputKind.Down, x: 10, y: 10, button: MouseButton.Left },
        { kind: PointerInputKind.Up, x: 10, y: 10, button: MouseButton.Left },
        { kind: PointerInputKind.Down, x: 10, y: 10, button: MouseButton.Left },
        { kind: PointerInputKind.Up, x: 10, y: 10, button: MouseButton.Left },
      ],
      root,
      layoutIndex,
      stateStore: store,
    });

    expect(counts).toEqual([1, 2]);
    expect(seenStore).toBe(store);
    expect(dispatcher.pressedStableId).toBeNull();
  });

  test("drag-off cancels press without capture", () => {
    let clicked = 0;
    const btn = makeNode(2, 0, 0, 50, 50, {
      onClick: () => clicked++,
    });
    const root = makeNode(1, 0, 0, 200, 200, {}, [btn]);
    const layoutIndex = indexOf(root);
    const dispatcher = new PointerDispatcher();

    dispatcher.dispatch({
      events: [
        { kind: PointerInputKind.Down, x: 10, y: 10, button: MouseButton.Left },
        { kind: PointerInputKind.Move, x: 150, y: 150 },
        {
          kind: PointerInputKind.Up,
          x: 150,
          y: 150,
          button: MouseButton.Left,
        },
      ],
      root,
      layoutIndex,
    });

    expect(clicked).toBe(0);
    expect(dispatcher.pressedStableId).toBeNull();
  });

  test("capturePointer keeps move and up routed to captured widget", () => {
    const movedCaptured: boolean[] = [];
    let clicked = 0;
    let upCaptured = false;
    const slider = makeNode(2, 0, 0, 50, 50, {
      onPointerDown: (p) => p.capturePointer?.(),
      onPointerMove: (p) => movedCaptured.push(p.captured),
      onPointerUp: (p) => {
        upCaptured = p.captured;
      },
      onClick: () => clicked++,
    });
    const root = makeNode(1, 0, 0, 200, 200, {}, [slider]);
    const layoutIndex = indexOf(root);
    const dispatcher = new PointerDispatcher();

    dispatcher.dispatch({
      events: [
        { kind: PointerInputKind.Down, x: 10, y: 10, button: MouseButton.Left },
        { kind: PointerInputKind.Move, x: 150, y: 150 },
        {
          kind: PointerInputKind.Up,
          x: 150,
          y: 150,
          button: MouseButton.Left,
        },
      ],
      root,
      layoutIndex,
    });

    expect(movedCaptured).toEqual([true]);
    expect(upCaptured).toBe(true);
    expect(clicked).toBe(1);
    expect(dispatcher.capturedStableId).toBeNull();
  });

  test("button mismatch does not fire click and reset clears state", () => {
    let clicked = 0;
    const btn = makeNode(2, 0, 0, 50, 50, {
      onClick: () => clicked++,
    });
    const root = makeNode(1, 0, 0, 200, 200, {}, [btn]);
    const layoutIndex = indexOf(root);
    const dispatcher = new PointerDispatcher();

    dispatcher.dispatch({
      events: [
        { kind: PointerInputKind.Down, x: 10, y: 10, button: MouseButton.Left },
        { kind: PointerInputKind.Up, x: 10, y: 10, button: MouseButton.Right },
      ],
      root,
      layoutIndex,
    });
    expect(clicked).toBe(0);
    expect(dispatcher.pressedStableId).toBe(2);

    dispatcher.reset();
    expect(dispatcher.hoveredStableId).toBeNull();
    expect(dispatcher.pressedStableId).toBeNull();
    expect(dispatcher.capturedStableId).toBeNull();
  });
});
