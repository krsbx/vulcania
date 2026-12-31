import { describe, expect, test } from "bun:test";
import { Overflow, WidgetType } from "./enums.ts";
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
});
