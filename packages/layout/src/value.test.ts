import { describe, expect, test } from "bun:test";
import { valueToRatio } from "./value.ts";

describe("valueToRatio", () => {
  test("normalizes and clamps values into [0, 1]", () => {
    expect(valueToRatio({ value: 50, min: 0, max: 100 })).toBe(0.5);
    expect(valueToRatio({ value: -10, min: 0, max: 100 })).toBe(0);
    expect(valueToRatio({ value: 150, min: 0, max: 100 })).toBe(1);
    expect(valueToRatio({ value: 5, min: 10, max: 10 })).toBe(0);
  });
});
