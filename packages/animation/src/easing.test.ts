import { EasingName } from "@vulcania/layout";
import { describe, expect, test } from "bun:test";
import { easings } from "./easing.ts";

describe("easings edge cases", () => {
  test("EaseIn starts slow (midpoint below linear)", () => {
    expect(easings[EasingName.EaseIn](0.5)).toBe(0.125);
    expect(easings[EasingName.EaseIn](0.5)).toBeLessThan(0.5);
  });

  test("EaseOut starts fast (midpoint above linear)", () => {
    expect(easings[EasingName.EaseOut](0.5)).toBe(0.75);
    expect(easings[EasingName.EaseOut](0.5)).toBeGreaterThan(0.5);
  });

  test("EaseInOut is symmetric around 0.5", () => {
    expect(easings[EasingName.EaseInOut](0.5)).toBe(0.5);
    expect(easings[EasingName.EaseInOut](0.25)).toBeCloseTo(
      1 - easings[EasingName.EaseInOut](0.75),
      10
    );
  });
});
