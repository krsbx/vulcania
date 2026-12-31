import type { Coordinate2D } from "@vulcania/layout";
import { describe, expect, test } from "bun:test";
import { contains, fanTriangulate, isConvex, signedArea } from "./utils.ts";

describe("tesselate/utils", () => {
  const square: Coordinate2D[] = [
    { x: 0, y: 0 },
    { x: 10, y: 0 },
    { x: 10, y: 10 },
    { x: 0, y: 10 },
  ];

  test("signedArea returns half the shoelace sum", () => {
    expect(signedArea(square)).toBe(100);
    expect(signedArea([...square].reverse())).toBe(-100);
  });

  test("contains checks point-in-polygon via crossing number", () => {
    expect(contains(square, { x: 5, y: 5 })).toBe(true);
    expect(contains(square, { x: 15, y: 5 })).toBe(false);
    expect(contains(square, { x: -1, y: 5 })).toBe(false);
  });

  test("isConvex handles convex, concave, and degenerate rings", () => {
    expect(isConvex(square)).toBe(true);
    expect(
      isConvex([
        { x: 0, y: 0 },
        { x: 1, y: 1 },
      ])
    ).toBe(false);

    const concave: Coordinate2D[] = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
      { x: 5, y: 3 },
      { x: 0, y: 10 },
    ];
    expect(isConvex(concave)).toBe(false);
  });

  test("fanTriangulate emits n - 2 triangles from vertex 0", () => {
    const out: number[] = [];
    fanTriangulate(square, out);
    expect(out).toHaveLength(12);
    expect(out.slice(0, 6)).toEqual([0, 0, 10, 0, 10, 10]);
    expect(out.slice(6, 12)).toEqual([0, 0, 10, 10, 0, 10]);
  });
});
