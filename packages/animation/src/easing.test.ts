import { EasingName } from "@vulcania/layout";
import { describe, expect, test } from "bun:test";
import { easings } from "./easing.ts";

describe("easings edge cases", () => {
  test("Linear returns input unchanged", () => {
    expect(easings[EasingName.Linear](0)).toBe(0);
    expect(easings[EasingName.Linear](0.5)).toBe(0.5);
    expect(easings[EasingName.Linear](1)).toBe(1);
  });

  test("Ease is cubic ease-out", () => {
    expect(easings[EasingName.Ease](0)).toBe(0);
    expect(easings[EasingName.Ease](0.5)).toBe(0.875);
    expect(easings[EasingName.Ease](1)).toBe(1);
  });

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
