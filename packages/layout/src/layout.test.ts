import { describe, expect, test } from "bun:test";
import {
  FlexDirection,
  FlexWrap,
  Overflow,
  Position,
  WidgetType,
} from "./enums.ts";
import { layoutFlex } from "./layout.ts";
import type { WidgetDescriptor } from "./style.ts";
import type { LayoutContext, LayoutNode } from "./types.ts";

function makeContext(
  scrollOffset: { x: number; y: number } = { x: 0, y: 0 }
): LayoutContext {
  let id = 1;
  return {
    layoutIndex: new Map<number, LayoutNode>(),
    focusableNodes: [],
    scrollOffsetOf: () => scrollOffset,
    getImageSize: () => null,
    getStableId: (widget: WidgetDescriptor): number =>
      widget._virtualStableId ?? id++,
    measureText: (text: string) => ({ width: text.length * 10, height: 20 }),
  };
}

describe("layoutFlex scroll & focusable", () => {
  test("collects focusable nodes and shifts children by scroll offset", () => {
    const ctx = makeContext({ x: 10, y: 25 });
    const tree: WidgetDescriptor = {
      type: WidgetType.View,
      props: {},
      style: {
        width: 200,
        height: 100,
        overflow: Overflow.Scroll,
        focusable: true,
      },
      children: [
        { type: WidgetType.View, props: {}, style: { width: 50, height: 50 } },
      ],
    };

    const root = layoutFlex({
      node: tree,
      x: 0,
      y: 0,
      availableWidth: 200,
      availableHeight: 100,
      ctx,
    });

    expect(ctx.focusableNodes).toHaveLength(1);
    expect(ctx.layoutIndex.get(root.stableId)).toBe(root);
    expect(root.children[0]!.screenX).toBe(-10);
    expect(root.children[0]!.screenY).toBe(-25);
  });

  test("auto-sizes row/column containers, wraps flow children, and positions absolute children", () => {
    const ctx = makeContext();
    const rowTree: WidgetDescriptor = {
      type: WidgetType.View,
      props: {},
      style: {
        flexDirection: FlexDirection.Row,
        flexWrap: FlexWrap.Wrap,
        gap: 10,
        padding: 4,
      },
      children: [
        { type: WidgetType.View, props: {}, style: { width: 30, height: 20 } },
        { type: WidgetType.View, props: {}, style: { width: 40, height: 25 } },
        {
          type: WidgetType.View,
          props: {},
          style: {
            position: Position.Absolute,
            left: 5,
            top: 6,
            width: 12,
            height: 12,
          },
        },
      ],
    };

    const row = layoutFlex({
      node: rowTree,
      x: 0,
      y: 0,
      availableWidth: 200,
      availableHeight: 200,
      ctx,
    });
    expect(row.width).toBe(30 + 40 + 10 + 8);
    expect(row.height).toBe(25 + 8);
    expect(row.children).toHaveLength(3);

    const colTree: WidgetDescriptor = {
      type: WidgetType.View,
      props: {},
      style: {
        flexDirection: FlexDirection.Column,
        gap: 6,
        padding: 2,
      },
      children: [
        { type: WidgetType.View, props: {}, style: { width: 50, height: 15 } },
        { type: WidgetType.View, props: {}, style: { width: 35, height: 20 } },
      ],
    };

    const col = layoutFlex({
      node: colTree,
      x: 0,
      y: 0,
      availableWidth: 200,
      availableHeight: 200,
      ctx,
    });
    expect(col.width).toBe(50 + 4);
    expect(col.height).toBe(15 + 20 + 6 + 4);
  });
});
