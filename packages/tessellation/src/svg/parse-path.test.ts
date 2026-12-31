import { describe, expect, test } from "bun:test";
import { PathCommandType } from "../enums.ts";
import { parseSvgPath } from "./parse-path.ts";

describe("parseSvgPath edge cases", () => {
  test("parses relative m with implicit line pairs, s, q, t, and degenerate arcs", () => {
    const p = parseSvgPath(
      "m 1 2 3 4 s 1 2 3 4 q 1 2 3 4 t 5 6 a 0 5 0 0 1 2 2 a 5 5 0 0 1 0 0"
    );

    expect(p.commands[0]!.type).toBe(PathCommandType.Move);
    expect(p.commands.some((c) => c.type === PathCommandType.Cubic)).toBe(true);
    expect(
      p.commands.filter((c) => c.type === PathCommandType.Quadratic)
    ).toHaveLength(2);
    expect(
      p.commands.filter((c) => c.type === PathCommandType.Line).length
    ).toBeGreaterThanOrEqual(3);
  });

  test("throws when cubic, quad, or arc appear before moveto", () => {
    expect(() => parseSvgPath("C 1 2 3 4 5 6")).toThrow(/moveto/);
    expect(() => parseSvgPath("Q 1 2 3 4")).toThrow(/moveto/);
    expect(() => parseSvgPath("A 5 5 0 0 1 10 0")).toThrow(/moveto/);
  });

  test("reports end of input when number is truncated", () => {
    expect(() => parseSvgPath("M ")).toThrow(/end of input/);
  });
});
