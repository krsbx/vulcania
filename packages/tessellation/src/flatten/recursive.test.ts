import { describe, expect, test } from "bun:test";
import { MAX_RECURSION_DEPTH } from "./constants.ts";
import {
  flattenCubicRecursive,
  flattenQuadraticRecursive,
} from "./recursive.ts";

describe("flatten/recursive", () => {
  test("flattenQuadraticRecursive returns only endpoint when curve is within tolerance", () => {
    const points = flattenQuadraticRecursive({
      from: { x: 0, y: 0 },
      control: { x: 50, y: 0 },
      to: { x: 100, y: 0 },
      tolerance: 0.5,
      depth: 0,
    });

    expect(points).toEqual([{ x: 100, y: 0 }]);
  });

  test("flattenQuadraticRecursive subdivides curved quadratic and ends at target", () => {
    const points = flattenQuadraticRecursive({
      from: { x: 0, y: 0 },
      control: { x: 50, y: 100 },
      to: { x: 100, y: 0 },
      tolerance: 1,
      depth: 0,
    });

    expect(points.length).toBeGreaterThan(1);
    expect(points.at(-1)).toEqual({ x: 100, y: 0 });
  });

  test("flattenQuadraticRecursive stops at MAX_RECURSION_DEPTH", () => {
    const points = flattenQuadraticRecursive({
      from: { x: 0, y: 0 },
      control: { x: 50, y: 1000 },
      to: { x: 100, y: 0 },
      tolerance: 0,
      depth: MAX_RECURSION_DEPTH,
    });

    expect(points).toEqual([{ x: 100, y: 0 }]);
  });

  test("flattenCubicRecursive returns only endpoint when curve is within tolerance", () => {
    const points = flattenCubicRecursive({
      from: { x: 0, y: 0 },
      control1: { x: 30, y: 0 },
      control2: { x: 70, y: 0 },
      to: { x: 100, y: 0 },
      tolerance: 0.5,
      depth: 0,
    });

    expect(points).toEqual([{ x: 100, y: 0 }]);
  });

  test("flattenCubicRecursive subdivides S-curve and ends at target", () => {
    const points = flattenCubicRecursive({
      from: { x: 0, y: 0 },
      control1: { x: 30, y: 100 },
      control2: { x: 70, y: -100 },
      to: { x: 100, y: 0 },
      tolerance: 1,
      depth: 0,
    });

    expect(points.length).toBeGreaterThan(1);
    expect(points.at(-1)).toEqual({ x: 100, y: 0 });
  });

  test("flattenCubicRecursive stops at MAX_RECURSION_DEPTH", () => {
    const points = flattenCubicRecursive({
      from: { x: 0, y: 0 },
      control1: { x: 25, y: 1000 },
      control2: { x: 75, y: -1000 },
      to: { x: 100, y: 0 },
      tolerance: 0,
      depth: MAX_RECURSION_DEPTH,
    });

    expect(points).toEqual([{ x: 100, y: 0 }]);
  });
});
