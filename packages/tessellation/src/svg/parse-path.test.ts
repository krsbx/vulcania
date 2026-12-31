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

  test("parses full command set including M implicit L, L, H, h, V, v, C, c, S, Q, A, Z, z", () => {
    const p = parseSvgPath(
      "M 0 0 10 0 L 20 0 H 30 h 10 V 10 v 10 C 40 30 30 40 20 40 c -5 0 -10 -5 -10 -10 S 0 20 0 10 Q 5 5 10 0 T 20 0 A 5 5 0 0 1 30 0 A 10 5 0 0 1 50 0 Z z"
    );

    expect(p.commands[0]!.type).toBe(PathCommandType.Move);
    expect(p.commands.some((c) => c.type === PathCommandType.Arc)).toBe(true);
    expect(p.commands.some((c) => c.type === PathCommandType.Cubic)).toBe(true);
    expect(p.commands.some((c) => c.type === PathCommandType.Quadratic)).toBe(
      true
    );
    expect(p.commands.some((c) => c.type === PathCommandType.Close)).toBe(true);
  });

  test("throws on missing leading command, lineTo before moveto, unknown command, and invalid arc flag", () => {
    expect(() => parseSvgPath("10 20")).toThrow(/must start with a command/);
    expect(() => parseSvgPath("L 10 20")).toThrow(/moveto/);
    expect(() => parseSvgPath("M 0 0 X")).toThrow(/Unknown command/);
    expect(() => parseSvgPath("M 0 0 A 5 5 0 2 0 10 0")).toThrow(/arc flag/);
  });
});
