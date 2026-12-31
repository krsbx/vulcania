import { describe, expect, test } from "bun:test";
import { ListOrientation, WidgetType } from "../enums.ts";
import type { WidgetDescriptor } from "../style.ts";
import type { LayoutContext, LayoutNode } from "../types.ts";
import { listLayoutFlex, widgetLevelLayoutFlex } from "./list.ts";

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

describe("processor/list", () => {
  test("horizontal list generates leading and trailing spacers when scrolled", () => {
    const ctx = makeContext({ x: 200, y: 0 });
    const node: WidgetDescriptor = {
      type: WidgetType.List,
      props: {
        itemCount: 50,
        itemSize: 40,
        overscan: 1,
        orientation: ListOrientation.Horizontal,
        renderItem: (i: number): WidgetDescriptor => ({
          type: WidgetType.View,
          props: { index: i },
          style: {},
        }),
      },
      style: {},
    };
    const layoutNode: LayoutNode = {
      widget: node,
      stableId: 1,
      x: 0,
      y: 0,
      width: 120,
      height: 40,
      children: [],
      screenX: 0,
      screenY: 0,
    };

    listLayoutFlex({
      node,
      ctx,
      layoutNode,
      contentWidth: 120,
      contentHeight: 40,
      stableId: 1,
    });

    // firstVisible = max(0, floor(200/40) - 1) = 4
    // lastVisible = min(50, ceil(320/40) + 1) = 9
    // leading spacer + 5 items + trailing spacer = 7
    expect(node.children).toHaveLength(7);
    expect(node.children![0]!.style?.width).toBe(4 * 40);
    expect(node.children![6]!.style?.width).toBe((50 - 9) * 40);
  });

  test("vertical list generates leading and trailing spacers when scrolled", () => {
    const ctx = makeContext({ x: 0, y: 200 });
    const node: WidgetDescriptor = {
      type: WidgetType.List,
      props: {
        itemCount: 50,
        itemSize: 40,
        overscan: 1,
        orientation: ListOrientation.Vertical,
        renderItem: (i: number): WidgetDescriptor => ({
          type: WidgetType.View,
          props: { index: i },
          style: {},
        }),
      },
      style: {},
    };
    const layoutNode: LayoutNode = {
      widget: node,
      stableId: 1,
      x: 0,
      y: 0,
      width: 120,
      height: 120,
      children: [],
      screenX: 0,
      screenY: 0,
    };

    listLayoutFlex({
      node,
      ctx,
      layoutNode,
      contentWidth: 120,
      contentHeight: 120,
      stableId: 1,
    });

    expect(node.children).toHaveLength(7);
    expect(node.children![0]!.style?.height).toBe(4 * 40);
    expect(node.children![6]!.style?.height).toBe((50 - 9) * 40);
  });

  test("widgetLevelLayoutFlex ignores non-List widgets", () => {
    const ctx = makeContext();
    const node: WidgetDescriptor = {
      type: WidgetType.View,
      props: {},
      style: {},
    };
    const layoutNode: LayoutNode = {
      widget: node,
      stableId: 2,
      x: 0,
      y: 0,
      width: 10,
      height: 10,
      children: [],
      screenX: 0,
      screenY: 0,
    };

    widgetLevelLayoutFlex({
      node,
      ctx,
      layoutNode,
      contentWidth: 10,
      contentHeight: 10,
      stableId: 2,
    });

    expect(node.children).toBeUndefined();
  });

  test("widgetLevelLayoutFlex dispatches List widgets", () => {
    const ctx = makeContext({ x: 0, y: 0 });
    const node: WidgetDescriptor = {
      type: WidgetType.List,
      props: {
        itemCount: 3,
        itemSize: 20,
        renderItem: (i: number): WidgetDescriptor => ({
          type: WidgetType.View,
          props: { index: i },
          style: {},
        }),
      },
      style: {},
    };
    const layoutNode: LayoutNode = {
      widget: node,
      stableId: 3,
      x: 0,
      y: 0,
      width: 100,
      height: 100,
      children: [],
      screenX: 0,
      screenY: 0,
    };

    widgetLevelLayoutFlex({
      node,
      ctx,
      layoutNode,
      contentWidth: 100,
      contentHeight: 100,
      stableId: 3,
    });

    expect(node.children).toHaveLength(3);
  });
});
