import {
  Overflow,
  WidgetType,
  type LayoutNode,
  type ViewStyle,
} from "@vulcania/layout";
import { describe, expect, test } from "bun:test";
import { measureContent, ScrollDispatcher } from "./scroll.ts";

function makeNode(
  stableId: number,
  x: number,
  y: number,
  width: number,
  height: number,
  options: { style?: ViewStyle; children?: LayoutNode[] } = {}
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
      type: WidgetType.View,
      props: {},
      children: [],
      style: options.style,
    },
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

describe("measureContent", () => {
  test("measures child extent relative to node origin", () => {
    const child = makeNode(2, 10, 20, 120, 250);
    const parent = makeNode(1, 10, 20, 100, 100, { children: [child] });
    expect(measureContent(parent)).toEqual({
      contentWidth: 120,
      contentHeight: 250,
    });
  });

  test("returns zero size when node has no children", () => {
    const parent = makeNode(1, 10, 20, 100, 100);
    expect(measureContent(parent)).toEqual({
      contentWidth: 0,
      contentHeight: 0,
    });
  });
});

describe("ScrollDispatcher", () => {
  test("wheel event scrolls nearest scrollable ancestor with clamped bounds", () => {
    const child = makeNode(3, 0, 0, 200, 300);
    const scroller = makeNode(2, 0, 0, 100, 100, {
      style: { overflow: Overflow.Scroll },
      children: [child],
    });
    const root = makeNode(1, 0, 0, 200, 200, { children: [scroller] });
    const layoutIndex = indexOf(root);
    const dispatcher = new ScrollDispatcher();

    // SDL wheel down is negative scrollY → positive offset.y
    dispatcher.dispatch({
      wheelEvents: [{ mouseX: 20, mouseY: 20, scrollX: 30, scrollY: -40 }],
      root,
      layoutIndex,
      time: 16,
    });
    expect(dispatcher.offset(scroller)).toEqual({ x: 30, y: 40 });
    expect(dispatcher.offsetCount).toBe(1);

    // Clamp to maxScroll (x: 100, y: 200)
    dispatcher.dispatch({
      wheelEvents: [{ mouseX: 20, mouseY: 20, scrollX: 500, scrollY: -500 }],
      root,
      layoutIndex,
      time: 32,
    });
    expect(dispatcher.offset(scroller)).toEqual({ x: 100, y: 200 });
  });

  test("coasting continues scrolling after wheel stops and resets cleanly", () => {
    const child = makeNode(3, 0, 0, 100, 400);
    const scroller = makeNode(2, 0, 0, 100, 100, {
      style: { overflow: Overflow.Auto },
      children: [child],
    });
    const root = makeNode(1, 0, 0, 100, 100, { children: [scroller] });
    const layoutIndex = indexOf(root);
    const dispatcher = new ScrollDispatcher();

    dispatcher.dispatch({
      wheelEvents: [{ mouseX: 10, mouseY: 10, scrollX: 0, scrollY: -30 }],
      root,
      layoutIndex,
      time: 16,
    });
    const afterWheel = dispatcher.offset(scroller).y;
    expect(afterWheel).toBe(30);

    dispatcher.dispatch({
      wheelEvents: [],
      root,
      layoutIndex,
      time: 32,
    });
    expect(dispatcher.offset(scroller).y).toBeGreaterThan(afterWheel);

    dispatcher.reset();
    expect(dispatcher.offsetCount).toBe(0);
    expect(dispatcher.offset(scroller)).toEqual({ x: 0, y: 0 });
  });

  test("coasting drops unmounted scrollable widgets", () => {
    const child = makeNode(3, 0, 0, 100, 400);
    const scroller = makeNode(2, 0, 0, 100, 100, {
      style: { overflow: Overflow.Scroll },
      children: [child],
    });
    const root = makeNode(1, 0, 0, 100, 100, { children: [scroller] });
    const dispatcher = new ScrollDispatcher();

    dispatcher.dispatch({
      wheelEvents: [{ mouseX: 10, mouseY: 10, scrollX: 0, scrollY: -30 }],
      root,
      layoutIndex: indexOf(root),
      time: 16,
    });
    expect(dispatcher.offsetCount).toBe(1);

    // Next frame omits scroller from layoutIndex
    dispatcher.dispatch({
      wheelEvents: [],
      root: makeNode(1, 0, 0, 100, 100),
      layoutIndex: new Map(),
      time: 32,
    });
    expect(dispatcher.offsetCount).toBe(0);
  });

  test("ignores wheel events outside scrollable nodes", () => {
    const root = makeNode(1, 0, 0, 100, 100);
    const dispatcher = new ScrollDispatcher();
    dispatcher.dispatch({
      wheelEvents: [{ mouseX: 50, mouseY: 50, scrollX: 10, scrollY: -10 }],
      root,
      layoutIndex: indexOf(root),
      time: 16,
    });
    expect(dispatcher.offsetCount).toBe(0);
  });

  test("findPath backtracks across sibling branch and coast deletes low velocity", () => {
    const nonScroll = makeNode(2, 0, 0, 50, 50);
    const content = makeNode(4, 60, 0, 100, 400);
    const scroller = makeNode(3, 60, 0, 100, 100, {
      style: { overflow: Overflow.Scroll },
      children: [content],
    });
    const root = makeNode(1, 0, 0, 200, 200, {
      children: [nonScroll, scroller],
    });
    const layoutIndex = indexOf(root);
    const dispatcher = new ScrollDispatcher();

    // Hit scroller (second child) so findPath backtracks past nonScroll.
    dispatcher.dispatch({
      wheelEvents: [{ mouseX: 70, mouseY: 10, scrollX: 0, scrollY: -1 }],
      root,
      layoutIndex,
      time: 16,
    });
    expect(dispatcher.offset(scroller).y).toBe(1);

    // Let coast decay below VELOCITY_THRESHOLD (0.3) and remove velocity entry.
    for (let i = 2; i <= 20; i++) {
      dispatcher.dispatch({
        wheelEvents: [],
        root,
        layoutIndex,
        time: i * 16,
      });
    }
    const settled = dispatcher.offset(scroller).y;
    dispatcher.dispatch({
      wheelEvents: [],
      root,
      layoutIndex,
      time: 21 * 16,
    });
    expect(dispatcher.offset(scroller).y).toBe(settled);
  });
});
