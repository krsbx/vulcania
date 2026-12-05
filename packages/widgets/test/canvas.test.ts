import { parseColor } from "@vulcania/paint";
import { describe, expect, test } from "bun:test";
import { PaintOpKind } from "../src/harness.ts";
import { Canvas, Custom, renderHeadless } from "../src/index.ts";

describe("Canvas widget", () => {
  test("draw-callback geometry lands as a recorded triangles op", () => {
    const frame = renderHeadless(
      Canvas({
        draw: (ctx) => {
          ctx.fillStyle = "#ff0000";
          ctx.beginPath();
          ctx.rect(0, 0, 10, 10);
          ctx.fill();
        },
        style: { width: 50, height: 50 },
      }),
      { width: 100, height: 100 }
    );

    const triangles = frame.ops.filter((op) => op.op === PaintOpKind.Triangles);

    expect(triangles).toHaveLength(1);
    const op = triangles[0]!;
    if (op.op !== PaintOpKind.Triangles)
      throw new Error("expected a triangles op");

    // 10×10 square → 2 triangles → 12 floats, first vertex at the node origin.
    expect(op.positions).toHaveLength(12);
    expect(op.positions[0]).toBe(0);
    expect(op.positions[1]).toBe(0);
    expect(op.color).toBe(parseColor("#ff0000"));
  });

  test("the svg prop renders the parsed document through the same ops", () => {
    const frame = renderHeadless(
      Canvas({
        svg: `<svg viewBox="0 0 10 10">
          <rect width="10" height="10" fill="#123456"/>
          <circle cx="5" cy="5" r="2" fill="none" stroke="#abcdef" stroke-width="1"/>
        </svg>`,
        style: { width: 40, height: 40 },
      }),
      { width: 100, height: 100 }
    );

    const triangles = frame.ops.filter((op) => op.op === PaintOpKind.Triangles);

    // rect fill + circle stroke (fill=none skips the fill emission)
    expect(triangles).toHaveLength(2);
    const rectOp = triangles[0]!;
    const circleOp = triangles[1]!;
    if (
      rectOp.op !== PaintOpKind.Triangles ||
      circleOp.op !== PaintOpKind.Triangles
    ) {
      throw new Error("expected triangles ops");
    }
    expect(rectOp.color).toBe(parseColor("#123456"));
    expect(circleOp.color).toBe(parseColor("#abcdef"));
  });

  test("headless runs without a clip implementation on the mock gpu", () => {
    // The harness Painter has no pushClip (optional) — the canvas painter
    // must tolerate that and still emit the drawing.
    const frame = renderHeadless(
      Canvas({
        draw: (ctx) => {
          ctx.fillRect(-500, -500, 2000, 2000);
        },
        style: { width: 20, height: 20 },
      }),
      { width: 100, height: 100 }
    );

    const triangles = frame.ops.filter((op) => op.op === PaintOpKind.Triangles);
    expect(triangles).toHaveLength(1);
  });
});

describe("Custom widget", () => {
  test("the paint callback receives the node rect and resolved style", () => {
    const seen = { x: -1, y: -1, width: -1, height: -1 };

    const frame = renderHeadless(
      Custom({
        paint: (options) => {
          seen.x = options.x;
          seen.y = options.y;
          seen.width = options.width;
          seen.height = options.height;
        },
        style: { width: 30, height: 20, backgroundColor: "#111111" },
      }),
      { width: 100, height: 100 }
    );

    expect(seen).toEqual({ x: 0, y: 0, width: 30, height: 20 });
    // Background painted by the walk before the callback ran.
    expect(frame.ops.some((op) => op.op === PaintOpKind.Rect)).toBe(true);
  });
});
