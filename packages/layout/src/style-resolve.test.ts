import { describe, expect, test } from "bun:test";
import {
  clamp,
  layoutConstraints,
  resolveConstraint,
  resolveSize,
  resolveSpacing,
  ROOT_FONT_SIZE,
} from "./style-resolve.ts";

describe("resolveSize", () => {
  test("handles null, undefined, and raw numbers", () => {
    expect(resolveSize(undefined, 200)).toBe(0);
    expect(resolveSize(null, 200)).toBe(0);
    expect(resolveSize(42, 200)).toBe(42);
  });

  test("resolves px, %, em, rem, and unitless strings", () => {
    expect(resolveSize("24px", 200)).toBe(24);
    expect(resolveSize("50%", 200)).toBe(100);
    expect(resolveSize("2em", 200)).toBe(2 * ROOT_FONT_SIZE);
    expect(resolveSize("1.5rem", 200)).toBe(1.5 * ROOT_FONT_SIZE);
    expect(resolveSize("12", 200)).toBe(12);
  });

  test("returns 0 for unparseable strings", () => {
    expect(resolveSize("auto" as never, 200)).toBe(0);
  });
});

describe("resolveSpacing", () => {
  test("returns zeros for null/undefined", () => {
    expect(resolveSpacing(undefined, 100)).toEqual({
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
    });
    expect(resolveSpacing(null, 100)).toEqual({
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
    });
  });

  test("expands uniform number to all four sides", () => {
    expect(resolveSpacing(12, 100)).toEqual({
      top: 12,
      right: 12,
      bottom: 12,
      left: 12,
    });
  });

  test("expands 2-tuple [vertical, horizontal] and 4-tuple", () => {
    expect(resolveSpacing(["10%", 8], 200)).toEqual({
      top: 20,
      right: 8,
      bottom: 20,
      left: 8,
    });
    expect(resolveSpacing([1, 2, 3, 4], 200)).toEqual({
      top: 1,
      right: 2,
      bottom: 3,
      left: 4,
    });
  });

  test("resolves Spacing object per side", () => {
    expect(
      resolveSpacing({ top: 4, right: "10%", bottom: "1rem", left: "6px" }, 100)
    ).toEqual({
      top: 4,
      right: 10,
      bottom: ROOT_FONT_SIZE,
      left: 6,
    });
  });
});

describe("layoutConstraints / clamp / resolveConstraint", () => {
  test("layoutConstraints falls back to parent dimensions", () => {
    expect(layoutConstraints({ parentWidth: 300, parentHeight: 200 })).toEqual({
      minWidth: 0,
      maxWidth: 300,
      minHeight: 0,
      maxHeight: 200,
    });
    expect(
      layoutConstraints({
        width: 150,
        height: 80,
        parentWidth: 300,
        parentHeight: 200,
      })
    ).toEqual({
      minWidth: 0,
      maxWidth: 150,
      minHeight: 0,
      maxHeight: 80,
    });
  });

  test("clamp respects nullable min/max bounds", () => {
    expect(clamp({ value: 5, min: 10, max: 20 })).toBe(10);
    expect(clamp({ value: 25, min: 10, max: 20 })).toBe(20);
    expect(clamp({ value: 15, min: 10, max: 20 })).toBe(15);
    expect(clamp({ value: -5, min: null, max: null })).toBe(-5);
  });

  test("resolveConstraint returns null when undefined", () => {
    expect(resolveConstraint(undefined, 200)).toBeNull();
    expect(resolveConstraint("25%", 200)).toBe(50);
  });
});
