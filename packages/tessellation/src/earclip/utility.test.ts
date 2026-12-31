import type { Coordinate2D } from "@vulcania/layout";
import { describe, expect, test } from "bun:test";
import { pointInTriangle, triArea } from "./utility.ts";

describe("earclip/utility", () => {
  test("triArea returns positive for CCW and negative for CW triangles", () => {
    const a: Coordinate2D = { x: 0, y: 0 };
    const b: Coordinate2D = { x: 10, y: 0 };
    const c: Coordinate2D = { x: 0, y: 10 };

    expect(triArea(a, b, c)).toBe(100);
    expect(triArea(a, c, b)).toBe(-100);
  });

  test("pointInTriangle detects inside, boundary, and outside points", () => {
    const a: Coordinate2D = { x: 0, y: 0 };
    const b: Coordinate2D = { x: 10, y: 0 };
    const c: Coordinate2D = { x: 0, y: 10 };

    expect(pointInTriangle({ x: 2, y: 2 }, a, b, c)).toBe(true);
    expect(pointInTriangle({ x: 5, y: 0 }, a, b, c)).toBe(true);
    expect(pointInTriangle({ x: 8, y: 8 }, a, b, c)).toBe(false);
  });
});
