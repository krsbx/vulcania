import { describe, expect, test } from "bun:test";
import { PathCommandType } from "../enums.ts";
import { Path2D } from "./index.ts";

describe("Path2D edge cases", () => {
  test("curves without current point start subpath; closePath without start is no-op", () => {
    const p1 = new Path2D().closePath();
    expect(p1.commands).toHaveLength(0);

    const p2 = new Path2D().quadraticCurveTo({
      control: { x: 5, y: 5 },
      to: { x: 10, y: 0 },
    });
    expect(p2.commands[0]!.type).toBe(PathCommandType.Move);
    expect(p2.subpathStart).toEqual({ x: 10, y: 0 });

    const p3 = new Path2D().bezierCurveTo({
      control1: { x: 2, y: 5 },
      control2: { x: 8, y: 5 },
      to: { x: 10, y: 0 },
    });
    expect(p3.commands[0]!.type).toBe(PathCommandType.Move);
  });

  test("arcTo emits tangent arc for right-angle corner", () => {
    const p = new Path2D()
      .moveTo({ x: 0, y: 0 })
      .arcTo({
        from: { x: 0, y: 0 },
        via: { x: 10, y: 0 },
        to: { x: 10, y: 10 },
        radius: 3,
      });

    expect(p.commands.some((c) => c.type === PathCommandType.Arc)).toBe(true);
    expect(p.current).toEqual({ x: 10, y: 10 });
  });

  test("arcTo falls back to lineTo on zero-length or zero-angle segments", () => {
    const zeroLen = new Path2D().arcTo({
      from: { x: 5, y: 5 },
      via: { x: 5, y: 5 },
      to: { x: 10, y: 5 },
      radius: 2,
    });
    expect(zeroLen.commands[zeroLen.commands.length - 1]!.type).toBe(
      PathCommandType.Line
    );

    const zeroAngle = new Path2D()
      .moveTo({ x: 0, y: 0 })
      .arcTo({
        from: { x: 0, y: 0 },
        via: { x: 10, y: 0 },
        to: { x: 5, y: 0 },
        radius: 2,
      });
    expect(zeroAngle.commands[zeroAngle.commands.length - 1]!.type).toBe(
      PathCommandType.Line
    );
  });

  test("arcTo without current point starts subpath with Move", () => {
    const p = new Path2D().arcTo({
      from: { x: 0, y: 0 },
      via: { x: 10, y: 0 },
      to: { x: 10, y: 10 },
      radius: 3,
    });

    expect(p.commands[0]!.type).toBe(PathCommandType.Move);
    expect(p.commands.some((c) => c.type === PathCommandType.Arc)).toBe(true);
  });

  test("rect emits move, 3 lines, and closePath", () => {
    const p = new Path2D().rect({ x: 1, y: 2, width: 10, height: 20 });
    expect(p.commands.map((c) => c.type)).toEqual([
      PathCommandType.Move,
      PathCommandType.Line,
      PathCommandType.Line,
      PathCommandType.Line,
      PathCommandType.Close,
    ]);
    expect(p.current).toEqual({ x: 1, y: 2 });
  });

  test("arc without current point starts subpath with Move", () => {
    const p = new Path2D().arc({
      center: { x: 0, y: 0 },
      radius: 5,
      startAngle: 0,
      endAngle: Math.PI,
    });
    expect(p.commands[0]!.type).toBe(PathCommandType.Move);
    expect(p.commands[1]!.type).toBe(PathCommandType.Arc);
    expect(p.subpathStart).toEqual({ x: 5, y: 0 });
  });

  test("arcTo falls back to lineTo on 180-degree opposite colinear segments", () => {
    const p = new Path2D()
      .moveTo({ x: 0, y: 0 })
      .arcTo({
        from: { x: 0, y: 0 },
        via: { x: 10, y: 0 },
        to: { x: 20, y: 0 },
        radius: 5,
      });
    expect(p.commands[p.commands.length - 1]!.type).toBe(PathCommandType.Line);
    expect(p.current).toEqual({ x: 20, y: 0 });
  });
});
