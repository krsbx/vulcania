import { describe, expect, test } from "bun:test";
import { FlexDirection, WidgetType } from "./enums.ts";
import { layoutFlex } from "./layout.ts";
import type { WidgetDescriptor } from "./style.ts";
import type { LayoutContext, LayoutNode } from "./types.ts";
import { layoutSingleLine, layoutWrap } from "./wrap.ts";

function makeContext(): LayoutContext {
  let id = 1;
  return {
    layoutIndex: new Map<number, LayoutNode>(),
    focusableNodes: [],
    scrollOffsetOf: () => ({ x: 0, y: 0 }),
    getImageSize: () => null,
    getStableId: (widget: WidgetDescriptor): number =>
      widget._virtualStableId ?? id++,
    measureText: (text: string) => ({ width: text.length * 10, height: 20 }),
  };
}

describe("layoutSingleLine & layoutWrap", () => {
  test("layoutSingleLine positions column items sequentially", () => {
    const ctx = makeContext();
    const children: LayoutNode[] = [];
    const base = {
      flex: 0,
      flexShrink: 0,
      margin: { top: 0, right: 0, bottom: 0, left: 0 },
    };

    layoutSingleLine(
      {
        flow: [
          {
            ...base,
            widget: {
              type: WidgetType.View,
              props: {},
              style: { width: 50, height: 20 },
            },
            width: 50,
            height: 20,
          },
          {
            ...base,
            widget: {
              type: WidgetType.View,
              props: {},
              style: { width: 50, height: 30 },
            },
            width: 50,
            height: 30,
          },
        ],
        style: { flexDirection: FlexDirection.Column },
        padding: { top: 4, right: 0, bottom: 0, left: 6 },
        isRow: false,
        gap: 5,
        contentWidth: 100,
        contentHeight: 200,
        x: 0,
        y: 0,
        children,
        ctx,
        scrollAccumulated: { x: 0, y: 0 },
      },
      layoutFlex
    );

    expect(children[0]!.x).toBe(6);
    expect(children[0]!.y).toBe(4);
    expect(children[1]!.y).toBe(29);
  });

  test("layoutWrap wraps column items into second column", () => {
    const ctx = makeContext();
    const children: LayoutNode[] = [];
    const base = {
      flex: 0,
      flexShrink: 0,
      margin: { top: 0, right: 0, bottom: 0, left: 0 },
    };

    layoutWrap(
      {
        flow: [
          {
            ...base,
            widget: {
              type: WidgetType.View,
              props: {},
              style: { width: 40, height: 60 },
            },
            width: 40,
            height: 60,
          },
          {
            ...base,
            widget: {
              type: WidgetType.View,
              props: {},
              style: { width: 40, height: 60 },
            },
            width: 40,
            height: 60,
          },
        ],
        style: { flexDirection: FlexDirection.Column },
        padding: { top: 0, right: 0, bottom: 0, left: 0 },
        isRow: false,
        gap: 10,
        contentWidth: 200,
        contentHeight: 100,
        x: 0,
        y: 0,
        children,
        ctx,
        scrollAccumulated: { x: 0, y: 0 },
      },
      layoutFlex
    );

    expect(children[0]!.x).toBe(0);
    expect(children[1]!.x).toBe(50); // 40 + 10 gap
    expect(children[1]!.y).toBe(0);
  });
});
