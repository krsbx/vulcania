import { describe, expect, test } from "bun:test";
import { PathCommandType } from "../enums.ts";
import { Path2DContour } from "./contour.ts";

describe("Path2DContour", () => {
  test("group returns empty array for empty input", () => {
    expect(Path2DContour.group([])).toEqual([]);
  });

  test("flattens quadratic, cubic, and arc commands without prior move", () => {
    const qContour = new Path2DContour([
      {
        type: PathCommandType.Quadratic,
        control: { x: 5, y: 10 },
        to: { x: 10, y: 0 },
      },
      {
        type: PathCommandType.Quadratic,
        control: { x: 15, y: 10 },
        to: { x: 20, y: 0 },
      },
      { type: PathCommandType.Line, to: { x: 10, y: 5 } },
      { type: PathCommandType.Close },
    ]).flatten();
    expect(qContour.contours.length).toBe(1);

    const cContour = new Path2DContour([
      {
        type: PathCommandType.Cubic,
        control1: { x: 2, y: 5 },
        control2: { x: 8, y: 5 },
        to: { x: 10, y: 0 },
      },
      {
        type: PathCommandType.Cubic,
        control1: { x: 12, y: -5 },
        control2: { x: 18, y: -5 },
        to: { x: 20, y: 0 },
      },
    ]).flatten();
    expect(cContour.polylines.length).toBe(1);

    const aContour = new Path2DContour([
      {
        type: PathCommandType.Arc,
        center: { x: 0, y: 0 },
        radius: 10,
        startAngle: 0,
        endAngle: Math.PI / 2,
      },
    ]).flatten();
    expect(aContour.polylines.length).toBe(1);
    expect(aContour.contours.length).toBeGreaterThanOrEqual(1);
  });

  test("dedups closing vertex identical to first vertex", () => {
    const contour = new Path2DContour([
      { type: PathCommandType.Move, to: { x: 0, y: 0 } },
      { type: PathCommandType.Line, to: { x: 10, y: 0 } },
      { type: PathCommandType.Line, to: { x: 10, y: 10 } },
      { type: PathCommandType.Line, to: { x: 0, y: 0 } },
      { type: PathCommandType.Close },
    ]).flatten();

    expect(contour.contours).toEqual([
      [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 10 },
      ],
    ]);
  });

  test("group nests contained contour as hole of smallest enclosing outer", () => {
    const outer = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 100 },
      { x: 0, y: 100 },
    ];
    const hole = [
      { x: 20, y: 20 },
      { x: 80, y: 20 },
      { x: 80, y: 80 },
      { x: 20, y: 80 },
    ];

    const groups = Path2DContour.group([outer, hole]);
    expect(groups).toHaveLength(1);
    expect(groups[0]!.outer).toBe(outer);
    expect(groups[0]!.holes).toEqual([hole]);
  });
});
