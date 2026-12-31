import { describe, expect, test } from "bun:test";
import { PaintOpKind, renderHeadless } from "./harness.ts";
import { Image } from "./widgets/image.ts";
import { Label } from "./widgets/label.ts";

describe("harness named fonts", () => {
  test("routes named font draws through recording font when fonts lookup returns a font", () => {
    const { ops } = renderHeadless(
      Label({
        text: "hello",
        font: "mono",
        style: { width: 100, height: 24 },
      }),
      {
        width: 200,
        height: 100,
        fonts: (name) =>
          name === "mono"
            ? {
                draw: () => {},
                measure: (t) => ({ width: t.length * 9, height: 18 }),
              }
            : undefined,
      }
    );

    expect(
      ops.some((op) => op.op === PaintOpKind.Text && op.text === "hello")
    ).toBe(true);
  });

  test("falls back to default font when named font lookup returns undefined", () => {
    const { ops } = renderHeadless(
      Label({
        text: "hello",
        font: "missing",
        style: { width: 100, height: 24 },
      }),
      {
        width: 200,
        height: 100,
        fonts: () => undefined,
      }
    );

    expect(
      ops.some((op) => op.op === PaintOpKind.Text && op.text === "hello")
    ).toBe(true);
  });

  test("defaults getImageSize to null for Image without explicit dimensions", () => {
    const { root } = renderHeadless(Image({ src: "test.png" }), {
      width: 100,
      height: 100,
    });

    expect(root.width).toBe(100);
    expect(root.height).toBe(100);
  });
});
