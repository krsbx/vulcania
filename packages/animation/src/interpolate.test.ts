import { describe, expect, test } from "bun:test";
import { interpolate } from "./interpolate.ts";

describe("interpolate edge cases", () => {
  test("extrapolates numbers when t is outside [0, 1]", () => {
    expect(interpolate(10, 20, 0)).toBe(10);
    expect(interpolate(10, 20, 1)).toBe(20);
    expect(interpolate(10, 20, 1.5)).toBe(25);
  });

  test("interpolates transparent to opaque color", () => {
    expect(interpolate("transparent", "#ff0000ff", 0)).toBe("#00000000");
    expect(interpolate("transparent", "#ff0000ff", 1)).toBe("#ff0000ff");
    expect(interpolate("transparent", "#ff0000ff", 0.5)).toBe("#80000080");
  });

  test("falls back to color parsing when operands have mixed types", () => {
    expect(interpolate(0, "#ffffff", 0)).toBe("#ffff00ff");
    expect(interpolate(0, "#ffffff", 1)).toBe("#ffffffff");
  });
});
