import {
  PointerEvents,
  WidgetType,
  type LayoutNode,
  type ViewStyle,
} from "@vulcania/layout";
import { describe, expect, test } from "bun:test";
import { hitTest } from "./hit-test.ts";

function makeNode(
  stableId: number,
  screenX: number,
  screenY: number,
  width: number,
  height: number,
  options: { children?: LayoutNode[]; style?: ViewStyle } = {}
): LayoutNode {
  return {
    stableId,
    x: screenX,
    y: screenY,
    screenX,
    screenY,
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

describe("hitTest", () => {
  test("returns node when point is inside or on boundary", () => {
    const root = makeNode(1, 10, 20, 100, 50);
    expect(hitTest({ node: root, x: 50, y: 40 })).toBe(root);
    expect(hitTest({ node: root, x: 10, y: 20 })).toBe(root);
    expect(hitTest({ node: root, x: 110, y: 70 })).toBe(root);
  });

  test("returns null outside node bounds", () => {
    const root = makeNode(1, 10, 20, 100, 50);
    expect(hitTest({ node: root, x: 9, y: 40 })).toBeNull();
    expect(hitTest({ node: root, x: 50, y: 71 })).toBeNull();
  });

  test("prefers deepest last sibling over earlier siblings and parent", () => {
    const first = makeNode(2, 0, 0, 100, 100);
    const second = makeNode(3, 0, 0, 100, 100);
    const root = makeNode(1, 0, 0, 200, 200, { children: [first, second] });

    expect(hitTest({ node: root, x: 50, y: 50 })).toBe(second);
  });

  test("skips nodes with PointerEvents.None", () => {
    const overlay = makeNode(2, 0, 0, 100, 100, {
      style: { pointerEvents: PointerEvents.None },
    });
    const root = makeNode(1, 0, 0, 100, 100, { children: [overlay] });

    expect(hitTest({ node: root, x: 50, y: 50 })).toBe(root);
  });
});
