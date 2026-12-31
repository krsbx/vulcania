import { describe, expect, test } from "bun:test";
import { FlexAlign, FlexJustify, Position, WidgetType } from "./enums.ts";
import { positionFlowChildren } from "./flow.ts";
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

describe("positionFlowChildren", () => {
  test("applies alignSelf and position: relative offset", () => {
    const ctx = makeContext();
    const children: LayoutNode[] = [];

    positionFlowChildren(
      {
        measurements: [
          {
            widget: {
              type: WidgetType.View,
              props: {},
              style: {
                width: 40,
                height: 20,
                alignSelf: FlexAlign.Center,
                position: Position.Relative,
                left: 5,
                top: 7,
              },
            },
            flex: 0,
            flexShrink: 0,
            margin: { top: 0, right: 0, bottom: 0, left: 0 },
            width: 40,
            height: 20,
          },
        ],
        alignItems: FlexAlign.Start,
        isRow: true,
        padding: { top: 0, right: 0, bottom: 0, left: 0 },
        crossAxisSize: 100,
        mainPos: 0,
        spaceBetweenGap: 0,
        spaceEvenlyGap: 0,
        justifyItems: FlexJustify.Start,
        x: 10,
        y: 20,
        gap: 0,
        ctx,
        children,
        scrollAccumulated: { x: 0, y: 0 },
      },
      layoutFlex
    );

    expect(children[0]!.x).toBe(15); // 10 + 0 + 5
    expect(children[0]!.y).toBe(67); // 20 + (100-20)/2 + 7
  });

  test("applies FlexAlign.End and SpaceBetween / SpaceEvenly gaps", () => {
    const makeMeasurement = (): {
      widget: WidgetDescriptor;
      flex: number;
      flexShrink: number;
      margin: { top: number; right: number; bottom: number; left: number };
      width: number;
      height: number;
    } => ({
      widget: {
        type: WidgetType.View,
        props: {},
        style: { width: 20, height: 20, alignSelf: FlexAlign.End },
      },
      flex: 0,
      flexShrink: 0,
      margin: { top: 0, right: 0, bottom: 0, left: 0 },
      width: 20,
      height: 20,
    });

    const betweenChildren: LayoutNode[] = [];
    positionFlowChildren(
      {
        measurements: [makeMeasurement(), makeMeasurement()],
        alignItems: FlexAlign.Start,
        isRow: true,
        padding: { top: 0, right: 0, bottom: 0, left: 0 },
        crossAxisSize: 100,
        mainPos: 0,
        spaceBetweenGap: 30,
        spaceEvenlyGap: 0,
        justifyItems: FlexJustify.SpaceBetween,
        x: 0,
        y: 0,
        gap: 0,
        ctx: makeContext(),
        children: betweenChildren,
        scrollAccumulated: { x: 0, y: 0 },
      },
      layoutFlex
    );
    expect(betweenChildren[0]!.y).toBe(80); // 100 - 20
    expect(betweenChildren[1]!.x).toBe(50); // 20 + 30

    const evenlyChildren: LayoutNode[] = [];
    positionFlowChildren(
      {
        measurements: [makeMeasurement(), makeMeasurement()],
        alignItems: FlexAlign.Start,
        isRow: true,
        padding: { top: 0, right: 0, bottom: 0, left: 0 },
        crossAxisSize: 100,
        mainPos: 10,
        spaceBetweenGap: 0,
        spaceEvenlyGap: 15,
        justifyItems: FlexJustify.SpaceEvenly,
        x: 0,
        y: 0,
        gap: 0,
        ctx: makeContext(),
        children: evenlyChildren,
        scrollAccumulated: { x: 0, y: 0 },
      },
      layoutFlex
    );
    expect(evenlyChildren[0]!.x).toBe(10);
    expect(evenlyChildren[1]!.x).toBe(45); // 10 + 20 + 15
  });
});
