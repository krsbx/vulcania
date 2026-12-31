import { describe, expect, test } from "bun:test";
import { Path2D } from "../path2d/index.ts";
import { tessellatePath } from "./index.ts";

describe("tessellatePath edge cases", () => {
  test("triangulates concave polygon via earclip", () => {
    const path = new Path2D()
      .moveTo({ x: 0, y: 0 })
      .lineTo({ x: 10, y: 0 })
      .lineTo({ x: 10, y: 10 })
      .lineTo({ x: 5, y: 4 })
      .lineTo({ x: 0, y: 10 })
      .closePath();

    const result = tessellatePath(path, { tolerance: 0.5 });
    expect(result.vertexCount).toBe(9);
  });
});
