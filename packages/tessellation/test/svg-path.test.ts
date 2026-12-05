import { describe, expect, test } from "bun:test";
import { parseSvgPath, PathCommandType } from "../src/index.ts";

describe("parseSvgPath — grammar", () => {
  test("M/L/Z with implicit repetition", () => {
    const path = parseSvgPath("M 0 0 L 10 0 10 10 L 0 10 Z");

    expect(path.commands.map((c) => c.type)).toEqual([
      PathCommandType.Move,
      PathCommandType.Line,
      PathCommandType.Line,
      PathCommandType.Line,
      PathCommandType.Close,
    ]);
  });

  test("post-M implicit pairs continue as lines", () => {
    const path = parseSvgPath("M0 0 10 0 10 10");

    expect(path.commands.map((c) => c.type)).toEqual([
      PathCommandType.Move,
      PathCommandType.Line,
      PathCommandType.Line,
    ]);
    expect(path.current).toEqual({ x: 10, y: 10 });
  });

  test("H/V hold the other axis; lowercase moves relative", () => {
    const path = parseSvgPath("M10 10 h5 v-5 H20 V2");

    expect(path.current).toEqual({ x: 20, y: 2 });
  });

  test("lowercase commands are relative to the current point", () => {
    const path = parseSvgPath("M10 10 l5 5 c1 0 2 0 3 0");

    const cubic = path.commands[2]!;

    expect(cubic.type).toBe(PathCommandType.Cubic);
    if (cubic.type === PathCommandType.Cubic) {
      // to = (10+5, 10+5) + (3, 0) = (18, 15)
      expect(cubic.to).toEqual({ x: 18, y: 15 });
    }
  });

  test("S reflects the previous cubic control; T reflects the quad control", () => {
    const path = parseSvgPath("M0 0 C1 1 2 1 3 0 S5 1 6 0 Q7 1 8 0 T10 0");

    const secondCubic = path.commands.filter(
      (c) => c.type === PathCommandType.Cubic
    )[1];
    if (secondCubic?.type === PathCommandType.Cubic) {
      // reflect (2,1) across (3,0) → (4,-1)
      expect(secondCubic.control1).toEqual({ x: 4, y: -1 });
    } else {
      throw new Error("expected a second cubic");
    }

    const secondQuad = path.commands.filter(
      (c) => c.type === PathCommandType.Quadratic
    )[1];
    if (secondQuad?.type === PathCommandType.Quadratic) {
      // reflect (7,1) across (8,0) → (9,-1)
      expect(secondQuad.control).toEqual({ x: 9, y: -1 });
    } else {
      throw new Error("expected a second quadratic");
    }
  });

  test("scientific notation and mixed separators", () => {
    const path = parseSvgPath("M0,0L1e1,0L10,1.5e-1");

    expect(path.current).toEqual({ x: 10, y: 0.15 });
  });

  test("glued arc flags parse without separators", () => {
    const path = parseSvgPath("M0 0 a5 5 0 0110 0");

    // Path2D.arc may emit a zero-noise connecting line before the arc —
    // an Arc command must exist and the endpoint must land on target.
    expect(path.commands.some((c) => c.type === PathCommandType.Arc)).toBe(
      true
    );
    expect(path.current!.x).toBeCloseTo(10, 9);
    expect(path.current!.y).toBeCloseTo(0, 9);
  });

  test("circular arcs stay symbolic; elliptical arcs become cubics", () => {
    const circular = parseSvgPath("M0 0 A5 5 0 0110 0");
    expect(circular.commands.some((c) => c.type === PathCommandType.Arc)).toBe(
      true
    );

    const elliptical = parseSvgPath("M0 0 A10 4 0 0112 0");
    // No Arc survives — the rx ≠ ry arc converted to cubic Béziers.
    expect(
      elliptical.commands.some((c) => c.type === PathCommandType.Arc)
    ).toBe(false);
    expect(
      elliptical.commands.some((c) => c.type === PathCommandType.Cubic)
    ).toBe(true);
    expect(elliptical.current).toEqual({ x: 12, y: 0 });
  });

  test("Z returns the current point to the subpath start", () => {
    const path = parseSvgPath("M5 5 L9 9 Z");

    expect(path.current).toEqual({ x: 5, y: 5 });
  });
});

describe("parseSvgPath — failure modes", () => {
  test("unknown command throws", () => {
    expect(() => parseSvgPath("X 0 0")).toThrow(/Unknown command/);
  });

  test("paths must start with a moveto", () => {
    expect(() => parseSvgPath("L 1 1")).toThrow(/moveto/);
    expect(() => parseSvgPath("10 10 20 20")).toThrow(/start with a command/);
  });

  test("malformed arc flags throw", () => {
    expect(() => parseSvgPath("M0 0 A5 5 0 20 0 10 0")).toThrow(/arc flag/);
  });

  test("truncated numbers throw with the offset", () => {
    expect(() => parseSvgPath("M0 0 L 10")).toThrow(/offset/);
  });
});
