import { describe, expect, test } from "bun:test";
import { flattenArc, flattenCubic, flattenQuadratic } from "./index.ts";

describe("flatten/index edge cases", () => {
  test("flattenArc handles anticlockwise wrap and tiny radius", () => {
    const ccw = flattenArc({
      center: { x: 0, y: 0 },
      radius: 10,
      startAngle: 0,
      endAngle: Math.PI / 2,
      anticlockwise: true,
    });
    expect(ccw.length).toBeGreaterThan(2);
    expect(ccw[ccw.length - 1]!.x).toBeCloseTo(0, 6);
    expect(ccw[ccw.length - 1]!.y).toBeCloseTo(10, 6);

    const tiny = flattenArc({
      center: { x: 5, y: 5 },
      radius: 0.1,
      startAngle: 0,
      endAngle: Math.PI,
      tolerance: 1,
    });
    expect(tiny).toHaveLength(1);
  });

  test("flattenQuadratic and flattenCubic respect custom tolerance", () => {
    const qLoose = flattenQuadratic({
      from: { x: 0, y: 0 },
      control: { x: 5, y: 10 },
      to: { x: 10, y: 0 },
      tolerance: 20,
    });
    expect(qLoose).toEqual([{ x: 10, y: 0 }]);

    const cLoose = flattenCubic({
      from: { x: 0, y: 0 },
      control1: { x: 3, y: 10 },
      control2: { x: 7, y: 10 },
      to: { x: 10, y: 0 },
      tolerance: 20,
    });
    expect(cLoose).toEqual([{ x: 10, y: 0 }]);
  });
});
