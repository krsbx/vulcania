import { describe, expect, test } from "bun:test";
import { endpointToCenterArc } from "./arc.ts";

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
});
