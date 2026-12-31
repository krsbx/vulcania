import { describe, expect, test } from "bun:test";
import { earclip } from "./index.ts";

describe("earclip", () => {
  test("ignores degenerate holes (< 3 vertices)", () => {
    const positions = earclip({
      outer: [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 10 },
        { x: 0, y: 10 },
      ],
      holes: [
        [
          { x: 2, y: 2 },
          { x: 4, y: 4 },
        ],
      ],
    });

    expect(positions).toHaveLength(12);
  });

  test("reverses CW outer ring and CCW hole before bridging", () => {
    // CW outer square
    const cwOuter = [
      { x: 0, y: 0 },
      { x: 0, y: 10 },
      { x: 10, y: 10 },
      { x: 10, y: 0 },
    ];
    // CCW inner square hole
    const ccwHole = [
      { x: 2, y: 2 },
      { x: 8, y: 2 },
      { x: 8, y: 8 },
      { x: 2, y: 8 },
    ];

    const positions = earclip({ outer: cwOuter, holes: [ccwHole] });
    // 4 outer + 4 hole + 2 bridge = 10 vertices -> 8 triangles -> 24 coords
    expect(positions.length).toBeGreaterThanOrEqual(24);
  });
});
