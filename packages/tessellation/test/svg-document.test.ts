import { describe, expect, test } from "bun:test";
import {
  applyMatrix,
  parseSvgDocument,
  PathCommandType,
} from "../src/index.ts";

describe("parseSvgDocument", () => {
  test("shapes become items with symbolic geometry", () => {
    const scene = parseSvgDocument(
      `<svg viewBox="0 0 100 50">
        <rect x="1" y="2" width="10" height="6"/>
        <circle cx="30" cy="10" r="5"/>
        <polygon points="0,0 5,0 5,5"/>
        <line x1="1" y1="1" x2="9" y2="9"/>
      </svg>`
    );

    expect(scene.viewBox).toEqual({ x: 0, y: 0, width: 100, height: 50 });
    expect(scene.items).toHaveLength(4);

    // rect is sharp (no rx)
    expect(scene.items[0]!.path.commands.map((c) => c.type)).toEqual([
      PathCommandType.Move,
      PathCommandType.Line,
      PathCommandType.Line,
      PathCommandType.Line,
      PathCommandType.Close,
    ]);

    // circle is a two-arc ring
    expect(
      scene.items[1]!.path.commands.filter(
        (c) => c.type === PathCommandType.Arc
      )
    ).toHaveLength(2);

    // polygon closes; line does not
    expect(scene.items[2]!.path.commands.at(-1)!.type).toBe(
      PathCommandType.Close
    );
    expect(scene.items[3]!.path.commands.at(-1)!.type).toBe(
      PathCommandType.Line
    );
  });

  test("g transforms compose in document order onto each item's matrix", () => {
    const scene = parseSvgDocument(
      `<svg viewBox="0 0 100 100">
        <g transform="translate(10 20)">
          <g transform="rotate(90)">
            <rect x="1" y="0" width="2" height="2"/>
          </g>
        </g>
      </svg>`
    );

    const matrix = scene.items[0]!.matrix;

    // (1,0) → rotate 90° → (0,1) → translate → (10,21)
    const mapped = applyMatrix(matrix, 1, 0);
    expect(mapped.x).toBeCloseTo(10, 9);
    expect(mapped.y).toBeCloseTo(21, 9);
  });

  test("percent lengths resolve against the viewBox axis", () => {
    const scene = parseSvgDocument(
      `<svg viewBox="0 0 200 100">
        <circle cx="50%" cy="50%" r="25%"/>
      </svg>`
    );

    // cx = 50% of 200 = 100; r = 25% of √(200²+100²)/√2 = 25% · 158.1139
    const radius = 0.25 * (Math.sqrt(200 * 200 + 100 * 100) / Math.SQRT2);
    const moveTo = scene.items[0]!.path.commands[0]!;

    expect(moveTo.type).toBe(PathCommandType.Move);
    if (moveTo.type === PathCommandType.Move) {
      expect(moveTo.to.x).toBeCloseTo(100 + radius, 6);
      expect(moveTo.to.y).toBeCloseTo(50, 6);
    }
  });

  test("fill/stroke inheritance and fill=none", () => {
    const scene = parseSvgDocument(
      `<svg viewBox="0 0 10 10">
        <g fill="red" stroke="blue" stroke-width="2">
          <rect width="5" height="5"/>
          <rect y="6" width="5" height="4" fill="none" fill-opacity="0.5"/>
        </g>
      </svg>`
    );

    expect(scene.items[0]!.fill).toBe("red");
    expect(scene.items[0]!.stroke).toEqual({ color: "blue", width: 2 });

    expect(scene.items[1]!.fill).toBeNull();
    expect(scene.items[1]!.stroke).toEqual({ color: "blue", width: 2 });
    expect(scene.items[1]!.opacity).toBeCloseTo(0.5, 9);
  });

  test("rounded rect clamps rx to half the shortest side", () => {
    const scene = parseSvgDocument(
      `<svg viewBox="0 0 10 10"><rect width="8" height="4" rx="99"/></svg>`
    );

    // rx clamps to 2 (height 4 / 2): first move is at (x + 2, y)
    const first = scene.items[0]!.path.commands[0]!;
    if (first.type === PathCommandType.Move) {
      expect(first.to).toEqual({ x: 2, y: 0 });
    } else {
      throw new Error("expected a move");
    }
  });

  test("unknown elements skip their whole subtree", () => {
    const scene = parseSvgDocument(
      `<svg viewBox="0 0 10 10">
        <defs><circle r="999"/></defs>
        <text>tspans <tspan>nest</tspan> too</text>
        <rect x="1" y="1" width="2" height="2"/>
      </svg>`
    );

    expect(scene.items).toHaveLength(1);
    expect(scene.items[0]!.path.commands[0]!.type).toBe(PathCommandType.Move);
  });

  test("entities decode in attribute values", () => {
    const scene = parseSvgDocument(
      `<svg viewBox="0 0 10 10"><rect width="2" height="2" fill="a&quot;b"/></svg>`
    );

    expect(scene.items[0]!.fill).toBe('a"b');
  });

  test("unsupported transform functions throw with the raw token", () => {
    expect(() =>
      parseSvgDocument(
        `<svg viewBox="0 0 10 10"><g transform="frobnicate(1)"><rect width="2" height="2"/></g></svg>`
      )
    ).toThrow(/frobnicate/);
  });
});
