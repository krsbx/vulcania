import { describe, expect, test } from "bun:test";
import { cubicDeviation, midpoint, quadraticDeviation } from "./utility.ts";

describe("flatten/utility", () => {
  test("midpoint averages two coordinates", () => {
    expect(midpoint({ x: 2, y: 4 }, { x: 6, y: 10 })).toEqual({ x: 4, y: 7 });
  });

  test("quadraticDeviation handles normal and zero-length chords", () => {
    expect(
      quadraticDeviation({
        from: { x: 0, y: 0 },
        control: { x: 5, y: 10 },
        to: { x: 10, y: 0 },
      })
    ).toBeCloseTo(10, 6);

    expect(
      quadraticDeviation({
        from: { x: 0, y: 0 },
        control: { x: 3, y: 4 },
        to: { x: 0, y: 0 },
      })
    ).toBeCloseTo(5, 6);
  });

  test("cubicDeviation returns max control point distance for normal and zero chords", () => {
    expect(
      cubicDeviation({
        from: { x: 0, y: 0 },
        control1: { x: 2, y: 3 },
        control2: { x: 8, y: 12 },
        to: { x: 10, y: 0 },
      })
    ).toBeCloseTo(12, 6);

    expect(
      cubicDeviation({
        from: { x: 0, y: 0 },
        control1: { x: 3, y: 4 },
        control2: { x: 6, y: 8 },
        to: { x: 0, y: 0 },
      })
    ).toBeCloseTo(10, 6);
  });
});
