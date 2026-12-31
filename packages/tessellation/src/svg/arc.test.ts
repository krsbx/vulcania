import { describe, expect, test } from "bun:test";
import {
  ellipticalArcToCubics,
  endpointToCenterArc,
  isCircularArc,
} from "./arc.ts";

describe("endpointToCenterArc", () => {
  test("throws when rx or ry is zero", () => {
    expect(() =>
      endpointToCenterArc({
        from: { x: 0, y: 0 },
        rx: 0,
        ry: 10,
        rotation: 0,
        largeArc: false,
        sweep: true,
        to: { x: 10, y: 0 },
      })
    ).toThrow(/Zero-radius/);
  });

  test("scales radii up when endpoints are farther than diameter", () => {
    const arc = endpointToCenterArc({
      from: { x: 0, y: 0 },
      rx: 2,
      ry: 2,
      rotation: 0,
      largeArc: false,
      sweep: true,
      to: { x: 10, y: 0 },
    });

    expect(arc.rx).toBeCloseTo(5, 6);
    expect(arc.ry).toBeCloseTo(5, 6);
  });

  test("ellipticalArcToCubics converts rotated elliptical arc into cubics", () => {
    const result = ellipticalArcToCubics({
      from: { x: 0, y: 0 },
      rx: 10,
      ry: 5,
      rotation: 30,
      largeArc: true,
      sweep: false,
      to: { x: 10, y: 5 },
    });

    expect(result.start.x).toBeCloseTo(0, 4);
    expect(result.start.y).toBeCloseTo(0, 4);
    expect(result.segments.length).toBeGreaterThanOrEqual(2);
    const last = result.segments[result.segments.length - 1]!.to;
    expect(last.x).toBeCloseTo(10, 4);
    expect(last.y).toBeCloseTo(5, 4);
  });

  test("isCircularArc checks radii equality within epsilon", () => {
    expect(isCircularArc(10, 10)).toBe(true);
    expect(isCircularArc(10, 10.0000001)).toBe(true);
    expect(isCircularArc(10, 5)).toBe(false);
  });
});
