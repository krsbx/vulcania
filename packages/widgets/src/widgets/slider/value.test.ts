import { StateStore } from "@vulcania/core";
import { describe, expect, test } from "bun:test";
import { RangeHandle } from "./drag.ts";
import { resolveRangeSliderState, resolveSliderValue } from "./value.ts";

describe("slider/value", () => {
  test("resolveSliderValue prefers controlled value, then store, then seed", () => {
    const store = new StateStore();
    expect(resolveSliderValue(store, 1, { value: 42, defaultValue: 10 })).toBe(
      42
    );
    expect(resolveSliderValue(store, 2, { defaultValue: 15, min: 5 })).toBe(15);
    expect(resolveSliderValue(undefined, 3, { min: 5 })).toBe(5);
  });

  test("resolveRangeSliderState preserves activeHandle in controlled mode", () => {
    const store = new StateStore();
    store.setState({
      stableId: 1,
      value: { low: 0, high: 0, activeHandle: RangeHandle.Low },
    });

    expect(
      resolveRangeSliderState(store, 1, { value: [20, 80], min: 0, max: 100 })
    ).toEqual({ low: 20, high: 80, activeHandle: RangeHandle.Low });

    expect(
      resolveRangeSliderState(undefined, 2, { defaultValue: [10, 90] })
    ).toEqual({ low: 10, high: 90, activeHandle: RangeHandle.High });
  });
});
