import { describe, expect, test } from "bun:test";
import { distributeFreeSpace, distributeShrinking } from "./calculator.ts";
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

describe("calculator", () => {
  test("distributeFreeSpace allocates proportionally minus main margin", () => {
    const a = makeMeasurement({
      flex: 1,
      width: 0,
      margin: { top: 0, right: 10, bottom: 0, left: 0 },
    });
    const b = makeMeasurement({ flex: 2, width: 0 });
    const fixed = makeMeasurement({ flex: 0, width: 50 });

    distributeFreeSpace({
      measurements: [a, b, fixed],
      totalFlex: 3,
      freeSpace: 300,
      isRow: true,
    });

    expect(a.width).toBe(90); // 100 - 10 margin
    expect(b.width).toBe(200);
    expect(fixed.width).toBe(50);
  });

  test("distributeFreeSpace updates height in column mode", () => {
    const a = makeMeasurement({ flex: 1, height: 0 });

    distributeFreeSpace({
      measurements: [a],
      totalFlex: 1,
      freeSpace: 180,
      isRow: false,
    });

    expect(a.height).toBe(180);
  });

  test("distributeShrinking reduces items clamped at 0", () => {
    const a = makeMeasurement({ flexShrink: 1, width: 100 });
    const b = makeMeasurement({ flexShrink: 3, width: 50 });
    const rigid = makeMeasurement({ flexShrink: 0, width: 80 });

    distributeShrinking({
      measurements: [a, b, rigid],
      totalFlex: 0,
      freeSpace: -100,
      isRow: true,
    });

    expect(a.width).toBe(75); // 100 - 25
    expect(b.width).toBe(0); // max(0, 50 - 75)
    expect(rigid.width).toBe(80);
  });

  test("distributeShrinking operates on height in column mode", () => {
    const a = makeMeasurement({ flexShrink: 1, height: 100 });

    distributeShrinking({
      measurements: [a],
      totalFlex: 0,
      freeSpace: -40,
      isRow: false,
    });

    expect(a.height).toBe(60);
  });
});
