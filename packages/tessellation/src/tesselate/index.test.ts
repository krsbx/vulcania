import { describe, expect, test } from "bun:test";
import { Path2D } from "../path2d/index.ts";
import { flattenPath, tessellatePath } from "./index.ts";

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

  test("triangulates convex hole-free polygon via fanTriangulate", () => {
    const path = new Path2D().rect({ x: 0, y: 0, width: 10, height: 10 });
    const result = tessellatePath(path);
    expect(result.vertexCount).toBe(6);
  });

  test("flattenPath returns polyline contours with closed state", () => {
    const path = new Path2D()
      .moveTo({ x: 0, y: 0 })
      .lineTo({ x: 10, y: 0 })
      .lineTo({ x: 10, y: 10 })
      .closePath();
    const polylines = flattenPath(path, 0.5);
    expect(polylines).toHaveLength(1);
    expect(polylines[0]!.closed).toBe(true);
    expect(polylines[0]!.points).toHaveLength(3);
  });
});
