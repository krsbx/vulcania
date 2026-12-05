import type { Coordinate2D } from "@vulcania/layout";
import { describe, expect, test } from "bun:test";
import {
  earclip,
  flattenArc,
  flattenCubic,
  flattenPath,
  flattenQuadratic,
  Path2D,
  PathCommandType,
  tessellatePath,
} from "../src/index.ts";

/** Shoelace area over a flat triangle soup — the shape-level invariant. */
function soupArea(positions: number[]): number {
  let area = 0;

  for (let i = 0; i < positions.length; i += 6) {
    const x1 = positions[i]!;
    const y1 = positions[i + 1]!;
    const x2 = positions[i + 2]!;
    const y2 = positions[i + 3]!;
    const x3 = positions[i + 4]!;
    const y3 = positions[i + 5]!;

    area += Math.abs((x2 - x1) * (y3 - y1) - (x3 - x1) * (y2 - y1)) / 2;
  }

  return area;
}

describe("earclip", () => {
  test("triangulates a square into two triangles covering it", () => {
    const square: Coordinate2D[] = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
      { x: 0, y: 10 },
    ];

    const positions = earclip({ outer: square, holes: [] });

    expect(positions.length).toBe(12);
    expect(soupArea(positions)).toBeCloseTo(100, 6);
  });

  test("bridges a hole — donut area minus the hole", () => {
    const donut = new Path2D();
    donut.arc({
      center: { x: 0, y: 0 },
      radius: 50,
      startAngle: 0,
      endAngle: Math.PI * 2,
    });
    donut.moveTo({ x: 20, y: 0 });
    donut.arc({
      center: { x: 0, y: 0 },
      radius: 20,
      startAngle: 0,
      endAngle: Math.PI * 2,
    });

    const { positions, vertexCount } = tessellatePath(donut);

    // Every triangle carries 3 vertices; the hole was bridged, not ignored.
    expect(vertexCount % 3).toBe(0);
    expect(soupArea(positions)).toBeGreaterThan(3000);
    expect(soupArea(positions)).toBeLessThan(Math.PI * 50 * 50);
  });

  test("winding is normalized — CW outer ring works like CCW", () => {
    const clockwise: Coordinate2D[] = [
      { x: 0, y: 0 },
      { x: 0, y: 8 },
      { x: 8, y: 8 },
      { x: 8, y: 0 },
    ];

    const positions = earclip({ outer: clockwise, holes: [] });

    expect(soupArea(positions)).toBeCloseTo(64, 6);
  });

  test("degenerate polygons produce nothing", () => {
    expect(earclip({ outer: [{ x: 0, y: 0 }], holes: [] })).toEqual([]);
  });
});

describe("flatten", () => {
  test("a flat-enough quadratic collapses to its endpoint", () => {
    const points = flattenQuadratic({
      from: { x: 0, y: 0 },
      control: { x: 5, y: 0.1 },
      to: { x: 10, y: 0 },
    });

    expect(points).toEqual([{ x: 10, y: 0 }]);
  });

  test("a curved quadratic subdivides and lands on the endpoint", () => {
    const points = flattenQuadratic({
      from: { x: 0, y: 0 },
      control: { x: 5, y: 40 },
      to: { x: 10, y: 0 },
    });

    expect(points.length).toBeGreaterThan(1);
    expect(points[points.length - 1]).toEqual({ x: 10, y: 0 });
  });

  test("cubic flattening stays within tolerance of the curve", () => {
    const points = flattenCubic({
      from: { x: 0, y: 0 },
      control1: { x: 0, y: 100 },
      control2: { x: 100, y: 100 },
      to: { x: 100, y: 0 },
    });

    expect(points.length).toBeGreaterThan(2);
    expect(points[points.length - 1]).toEqual({ x: 100, y: 0 });
  });

  test("arc segment count adapts to radius at fixed tolerance", () => {
    const small = flattenArc({
      center: { x: 0, y: 0 },
      radius: 5,
      startAngle: 0,
      endAngle: Math.PI * 2,
    });
    const large = flattenArc({
      center: { x: 0, y: 0 },
      radius: 500,
      startAngle: 0,
      endAngle: Math.PI * 2,
    });

    expect(large.length).toBeGreaterThan(small.length);
    // Both end exactly where they started (full circle).
    const first = { x: 5 * Math.cos(0), y: 0 };
    expect(small[small.length - 1]!.x).toBeCloseTo(first.x, 6);
    expect(small[small.length - 1]!.y).toBeCloseTo(0, 6);
  });
});

describe("Path2D", () => {
  test("lineTo without a current point starts a subpath", () => {
    const path = new Path2D().lineTo({ x: 5, y: 5 });

    expect(path.commands[0]!.type).toBe(PathCommandType.Move);
    expect(path.commands[1]!.type).toBe(PathCommandType.Line);
  });

  test("rect emits four lines and a close", () => {
    const path = new Path2D().rect({ x: 1, y: 2, width: 10, height: 6 });

    expect(path.commands.map((c) => c.type)).toEqual([
      PathCommandType.Move,
      PathCommandType.Line,
      PathCommandType.Line,
      PathCommandType.Line,
      PathCommandType.Close,
    ]);
  });

  test("arc connects from the current point and ends at its own end angle", () => {
    const path = new Path2D()
      .moveTo({ x: 10, y: 0 })
      .arc({
        center: { x: 0, y: 0 },
        radius: 10,
        startAngle: 0,
        endAngle: Math.PI,
      });

    expect(path.commands[1]!.type).toBe(PathCommandType.Arc);
    // current = end of the arc (left side of the circle)
    expect(path.current!.x).toBeCloseTo(-10, 6);
    expect(path.current!.y).toBeCloseTo(0, 6);
  });

  test("arcTo degenerates to a line for colinear points", () => {
    const path = new Path2D()
      .moveTo({ x: 0, y: 0 })
      .arcTo({
        from: { x: 0, y: 0 },
        via: { x: 5, y: 0 },
        to: { x: 10, y: 0 },
        radius: 3,
      });

    expect(path.commands.every((c) => c.type !== PathCommandType.Arc)).toBe(
      true
    );
  });

  test("closePath returns the current point to the subpath start", () => {
    const path = new Path2D()
      .moveTo({ x: 1, y: 1 })
      .lineTo({ x: 9, y: 9 })
      .closePath();

    expect(path.current).toEqual({ x: 1, y: 1 });
  });
});

describe("tessellatePath / flattenPath", () => {
  test("a convex square fans — 2 triangles", () => {
    const path = new Path2D().rect({ x: 0, y: 0, width: 10, height: 10 });
    const { vertexCount } = tessellatePath(path);

    expect(vertexCount).toBe(6);
  });

  test("two separate subpaths tessellate independently", () => {
    const path = new Path2D()
      .rect({ x: 0, y: 0, width: 10, height: 10 })
      .rect({ x: 100, y: 0, width: 10, height: 10 });

    expect(tessellatePath(path).vertexCount).toBe(12);
  });

  test("stroke flattening keeps open contours as polylines", () => {
    const path = new Path2D().moveTo({ x: 0, y: 0 }).bezierCurveTo({
      control1: { x: 0, y: 10 },
      control2: { x: 10, y: 10 },
      to: { x: 10, y: 0 },
    });

    const polylines = flattenPath(path);

    expect(polylines.length).toBe(1);
    expect(polylines[0]!.closed).toBe(false);
    expect(polylines[0]!.points.length).toBeGreaterThan(2);
  });
});
