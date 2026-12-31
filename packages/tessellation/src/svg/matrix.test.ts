import { describe, expect, test } from "bun:test";
import {
  applyMatrix,
  determinant,
  parseTransform,
  preservesCircularity,
} from "./matrix.ts";

describe("svg matrix", () => {
  test("determinant reflects mirror sign", () => {
    expect(determinant(parseTransform("scale(2, 3)"))).toBe(6);
    expect(determinant(parseTransform("scale(-1, 1)"))).toBe(-1);
  });

  test("preservesCircularity distinguishes uniform scale/rotation from shear/non-uniform", () => {
    expect(preservesCircularity(parseTransform("rotate(45) scale(2)"))).toBe(
      true
    );
    expect(preservesCircularity(parseTransform("scale(2, 3)"))).toBe(false);
    expect(preservesCircularity(parseTransform("skewX(20)"))).toBe(false);
  });

  test("parses rotate with pivot, scale, matrix, skewX, skewY, translate", () => {
    const pivoted = parseTransform("rotate(90 10 20)");
    expect(pivoted.e).toBeCloseTo(30, 6);
    expect(pivoted.f).toBeCloseTo(10, 6);

    const uniform = parseTransform("scale(3)");
    expect(uniform).toEqual({ a: 3, b: 0, c: 0, d: 3, e: 0, f: 0 });

    const mat = parseTransform("matrix(1 2 3 4 5 6)");
    expect(mat).toEqual({ a: 1, b: 2, c: 3, d: 4, e: 5, f: 6 });

    const sx = parseTransform("skewX(45)");
    expect(sx.c).toBeCloseTo(1, 6);

    const sy = parseTransform("skewY(45)");
    expect(sy.b).toBeCloseTo(1, 6);

    const tr = parseTransform("translate(10 20)");
    expect(tr).toEqual({ a: 1, b: 0, c: 0, d: 1, e: 10, f: 20 });
    expect(applyMatrix(tr, 3, 4)).toEqual({ x: 13, y: 24 });
  });

  test("throws on unsupported transform name", () => {
    expect(() => parseTransform("bogus(1 2)")).toThrow(
      /Unsupported SVG transform/
    );
  });
});
