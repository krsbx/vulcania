import { describe, expect, test } from "bun:test";
import { crossMargin, mainMargin, mainSize } from "./axis.ts";
import { WidgetType } from "./enums.ts";
import type { ChildMeasurements } from "./types.ts";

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

describe("axis helpers", () => {
  test("selects main/cross size and margins for row and column", () => {
    const m = makeMeasurement({
      width: 120,
      height: 40,
      margin: { top: 1, right: 2, bottom: 3, left: 4 },
    });

    expect(mainSize(m, true)).toBe(120);
    expect(mainSize(m, false)).toBe(40);
    expect(mainMargin(m, true)).toBe(6);
    expect(mainMargin(m, false)).toBe(4);
    expect(crossMargin(m, true)).toBe(4);
    expect(crossMargin(m, false)).toBe(6);
  });
});
