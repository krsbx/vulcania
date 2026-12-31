import { describe, expect, test } from "bun:test";
import { positionAbsolute } from "./absolute.ts";
import { Position, WidgetType } from "./enums.ts";
import { layoutFlex } from "./layout.ts";
import type { WidgetDescriptor } from "./style.ts";
import type { LayoutContext, LayoutNode } from "./types.ts";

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

describe("positionAbsolute", () => {
  test("positions from right/bottom when left/top omitted", () => {
    const ctx = makeContext();
    const children: LayoutNode[] = [];

    positionAbsolute(
      {
        m: {
          widget: {
            type: WidgetType.View,
            props: {},
            style: {
              position: Position.Absolute,
              right: 10,
              bottom: 20,
              width: 30,
              height: 40,
            },
          },
          flex: 0,
          flexShrink: 0,
          margin: { top: 0, right: 0, bottom: 0, left: 0 },
          width: 30,
          height: 40,
        },
        padding: { top: 5, right: 5, bottom: 5, left: 5 },
        contentWidth: 200,
        contentHeight: 100,
        x: 10,
        y: 20,
        children,
        ctx,
        scrollAccumulated: { x: 0, y: 0 },
      },
      layoutFlex
    );

    expect(children).toHaveLength(1);
    expect(children[0]!.x).toBe(10 + 5 + 200 - 30 - 10);
    expect(children[0]!.y).toBe(20 + 5 + 100 - 40 - 20);
  });

  test("defaults to padding origin and fills content when size omitted", () => {
    const ctx = makeContext();
    const children: LayoutNode[] = [];

    positionAbsolute(
      {
        m: {
          widget: {
            type: WidgetType.View,
            props: {},
            style: { position: Position.Absolute },
          },
          flex: 0,
          flexShrink: 0,
          margin: { top: 0, right: 0, bottom: 0, left: 0 },
          width: 0,
          height: 0,
        },
        padding: { top: 8, right: 8, bottom: 8, left: 12 },
        contentWidth: 180,
        contentHeight: 90,
        x: 0,
        y: 0,
        children,
        ctx,
        scrollAccumulated: { x: 0, y: 0 },
      },
      layoutFlex
    );

    expect(children[0]!.x).toBe(12);
    expect(children[0]!.y).toBe(8);
    expect(children[0]!.width).toBe(180);
    expect(children[0]!.height).toBe(90);
  });

  test("positions from left/top when specified", () => {
    const ctx = makeContext();
    const children: LayoutNode[] = [];

    positionAbsolute(
      {
        m: {
          widget: {
            type: WidgetType.View,
            props: {},
            style: {
              position: Position.Absolute,
              left: 15,
              top: 25,
              width: 30,
              height: 40,
            },
          },
          flex: 0,
          flexShrink: 0,
          margin: { top: 0, right: 0, bottom: 0, left: 0 },
          width: 30,
          height: 40,
        },
        padding: { top: 5, right: 5, bottom: 5, left: 10 },
        contentWidth: 200,
        contentHeight: 100,
        x: 4,
        y: 6,
        children,
        ctx,
        scrollAccumulated: { x: 0, y: 0 },
      },
      layoutFlex
    );

    expect(children).toHaveLength(1);
    expect(children[0]!.x).toBe(4 + 10 + 15);
    expect(children[0]!.y).toBe(6 + 5 + 25);
  });
});
