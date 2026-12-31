import { describe, expect, test } from "bun:test";
import {
  FlexAlign,
  FlexDirection,
  FlexJustify,
  Position,
  WidgetType,
} from "./enums.ts";
import {
  calculateMainContentSize,
  measureChildsComponent,
  wrapMeasurements,
} from "./measurement.ts";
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

describe("measureChildsComponent", () => {
  test("separates flow and absolute children and clamps constraints", () => {
    const ctx = makeContext();
    const children: WidgetDescriptor[] = [
      {
        type: WidgetType.View,
        props: {},
        style: { width: 250, height: 20, maxWidth: 100, flex: 1 },
      },
      {
        type: WidgetType.View,
        props: {},
        style: {
          position: Position.Absolute,
          width: 40,
          height: 40,
          flex: 2,
        },
      },
    ];

    const result = measureChildsComponent({
      children,
      parentWidth: 200,
      parentHeight: 200,
      ctx,
    });

    expect(result.flow).toHaveLength(1);
    expect(result.absolute).toHaveLength(1);
    expect(result.flow[0]!.width).toBe(100);
    expect(result.flow[0]!.flex).toBe(1);
    expect(result.flow[0]!.flexShrink).toBe(1);
    expect(result.absolute[0]!.flex).toBe(0);
    expect(result.maxW).toBe(100);
    expect(result.sumH).toBe(20);
  });

  test("computes intrinsic size for empty nested auto container", () => {
    const ctx = makeContext();
    const child: WidgetDescriptor = {
      type: WidgetType.View,
      props: {},
      style: { flexDirection: FlexDirection.Column },
      children: [],
    };

    const result = measureChildsComponent({
      children: [child],
      parentWidth: 200,
      parentHeight: 200,
      ctx,
    });

    expect(result.flow[0]!.width).toBe(0);
    expect(result.flow[0]!.height).toBe(0);
  });
});

describe("wrapMeasurements & calculateMainContentSize", () => {
  test("wrapMeasurements splits lines and computes crossSize", () => {
    const base = {
      widget: { type: WidgetType.View, props: {}, style: {} },
      flex: 0,
      flexShrink: 0,
      margin: { top: 0, right: 0, bottom: 0, left: 0 },
    };

    const lines = wrapMeasurements({
      measurements: [
        { ...base, width: 60, height: 20 },
        { ...base, width: 60, height: 35 },
        { ...base, width: 50, height: 15 },
      ],
      mainAxisSize: 130,
      gap: 10,
      isRow: true,
    });

    expect(lines).toHaveLength(2);
    expect(lines[0]!.measurements).toHaveLength(2);
    expect(lines[0]!.crossSize).toBe(35);
    expect(lines[1]!.measurements).toHaveLength(1);
    expect(lines[1]!.crossSize).toBe(15);
  });

  test("calculateMainContentSize handles all justify modes", () => {
    const padding = { top: 5, right: 5, bottom: 5, left: 10 };
    const m = {
      widget: { type: WidgetType.View, props: {}, style: {} },
      flex: 0,
      flexShrink: 0,
      margin: { top: 0, right: 0, bottom: 0, left: 0 },
      width: 40,
      height: 20,
    };

    const center = calculateMainContentSize({
      crossAxisSize: 100,
      mainAxisSize: 200,
      measurements: [m],
      totalGaps: 0,
      totalMainSize: 40,
      padding,
      style: { justifyContent: FlexJustify.Center, alignItems: FlexAlign.End },
      isRow: true,
    });
    expect(center.mainPos).toBe(90);
    expect(center.alignItems).toBe(FlexAlign.End);

    const end = calculateMainContentSize({
      crossAxisSize: 100,
      mainAxisSize: 200,
      measurements: [m],
      totalGaps: 0,
      totalMainSize: 40,
      padding,
      style: { justifyContent: FlexJustify.End },
      isRow: true,
    });
    expect(end.mainPos).toBe(170);

    const between = calculateMainContentSize({
      crossAxisSize: 100,
      mainAxisSize: 200,
      measurements: [m, m],
      totalGaps: 0,
      totalMainSize: 80,
      padding,
      style: { justifyContent: FlexJustify.SpaceBetween },
      isRow: true,
    });
    expect(between.spaceBetweenGap).toBe(120);

    const evenly = calculateMainContentSize({
      crossAxisSize: 100,
      mainAxisSize: 200,
      measurements: [m, m],
      totalGaps: 0,
      totalMainSize: 80,
      padding,
      style: { justifyContent: FlexJustify.SpaceEvenly },
      isRow: true,
    });
    expect(evenly.spaceEvenlyGap).toBe(40);
    expect(evenly.mainPos).toBe(50);
  });
});
