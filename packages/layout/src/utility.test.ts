import { describe, expect, test } from "bun:test";
import { WidgetType } from "./enums.ts";
import type { ChildMeasurements } from "./types.ts";
import { updateChildMeasurements } from "./utility.ts";

function makeMeasurement(
  overrides: Partial<ChildMeasurements> = {}
): ChildMeasurements {
  return {
    widget: { type: WidgetType.View, props: {}, style: {} },
    flex: 0,
    flexShrink: 0,
    margin: { top: 0, right: 0, bottom: 0, left: 0 },
    width: 100,
    height: 50,
    ...overrides,
  };
}

describe("updateChildMeasurements", () => {
  test("clamps main axis and fills empty cross axis in row mode", () => {
    const m = makeMeasurement({
      width: 50,
      height: 0,
      flex: 1,
      widget: {
        type: WidgetType.View,
        props: {},
        style: { maxWidth: 120, minHeight: 30 },
      },
    });

    const result = updateChildMeasurements({
      measurements: [m],
      contentWidth: 200,
      contentHeight: 80,
      isRow: true,
      gap: 10,
    });

    expect(m.width).toBe(120); // clamped from 200
    expect(m.height).toBe(80); // filled cross axis
    expect(result.mainAxisSize).toBe(200);
    expect(result.crossAxisSize).toBe(80);
    expect(result.totalGaps).toBe(0);
    expect(result.totalMainSize).toBe(120);
  });

  test("triggers shrinking when fixed items overflow main axis (column)", () => {
    const a = makeMeasurement({ width: 0, height: 80, flexShrink: 1 });
    const b = makeMeasurement({ width: 60, height: 80, flexShrink: 1 });

    const result = updateChildMeasurements({
      measurements: [a, b],
      contentWidth: 100,
      contentHeight: 110,
      isRow: false,
      gap: 10,
    });

    // overflow = (80 + 80 + 10) - 110 = 60 -> each shrinks by 30
    expect(a.height).toBe(50);
    expect(b.height).toBe(50);
    expect(a.width).toBe(100); // cross-axis fill
    expect(result.totalMainSize).toBe(110);
  });
});
