import * as realLayout from "@vulcania/layout";
import { describe, expect, mock, test } from "bun:test";
import { PaintOpKind, renderHeadless, serializeLayoutTree } from "./harness.ts";
import { Custom } from "./widgets/custom.ts";
import { Image } from "./widgets/image.ts";
import { Label } from "./widgets/label.ts";
import { View } from "./widgets/view.ts";

describe("harness named fonts", () => {
  test("routes named font draws through recording font when fonts lookup returns a font", () => {
    const { ops, root } = renderHeadless(
      View({
        children: [
          Label({
            text: "hello",
            font: "mono",
          }),
        ],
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

    expect(root.children[0]!.width).toBe(45);
    expect(
      ops.some((op) => op.op === PaintOpKind.Text && op.text === "hello")
    ).toBe(true);
  });

  test("falls back to default font and default measure when named font lookup returns undefined", () => {
    const { ops, root } = renderHeadless(
      View({
        children: [
          Label({
            text: "hello",
            font: "missing",
          }),
        ],
      }),
      {
        width: 200,
        height: 100,
        fonts: () => undefined,
      }
    );

    expect(root.children[0]!.width).toBe(40);
    expect(
      ops.some((op) => op.op === PaintOpKind.Text && op.text === "hello")
    ).toBe(true);
  });

  test("defaults getImageSize to null for Image without explicit dimensions", () => {
    const { root } = renderHeadless(
      View({
        children: [Image({ src: "test.png" })],
      }),
      {
        width: 100,
        height: 100,
      }
    );

    expect(root.children[0]!.width).toBe(0);
    expect(root.children[0]!.height).toBe(0);
  });

  test("serializeLayoutTree rounds coordinates and recurses into children", () => {
    const { root } = renderHeadless(
      View({
        style: { width: 100.126, height: 50.4 },
        children: [Label({ text: "hi" })],
      }),
      { width: 200, height: 100 }
    );

    const tree = serializeLayoutTree(root);
    expect(tree.w).toBe(100.13);
    expect(tree.h).toBe(50.4);
    expect(tree.children).toHaveLength(1);
    expect(tree.children[0]!.w).toBe(16);
  });

  test("records rect, rrect, texture, arc, ring, and triangle paint ops", () => {
    const tex = { id: 1 };
    const { ops } = renderHeadless(
      Custom({
        style: { width: 100, height: 100 },
        paint: ({ gpu }) => {
          gpu.fillRect({ x: 0, y: 0, w: 10, h: 10, color: 0xff0000ff });
          gpu.fillRoundedRect({
            x: 0,
            y: 0,
            w: 10,
            h: 10,
            radius: 2,
            color: 0xff0000ff,
          });
          gpu.drawTexture({
            texture: tex as unknown as Parameters<typeof gpu.drawTexture>[0]["texture"],
            x: 0,
            y: 0,
            w: 10,
            h: 10,
          });
          gpu.fillArc({
            cx: 5,
            cy: 5,
            radius: 5,
            startAngle: 0,
            endAngle: Math.PI,
            color: 0xff0000ff,
          });
          gpu.fillRing({
            cx: 5,
            cy: 5,
            radius: 5,
            innerRadius: 2,
            startAngle: 0,
            endAngle: Math.PI,
            color: 0xff0000ff,
          });
          gpu.fillTriangles({
            positions: [0, 0, 10, 0, 5, 10],
            color: 0xff0000ff,
          });
        },
      }),
      { width: 200, height: 200 }
    );

    const kinds = new Set(ops.map((op) => op.op));
    expect(kinds.has(PaintOpKind.Rect)).toBe(true);
    expect(kinds.has(PaintOpKind.RoundedRect)).toBe(true);
    expect(kinds.has(PaintOpKind.Texture)).toBe(true);
    expect(kinds.has(PaintOpKind.Arc)).toBe(true);
    expect(kinds.has(PaintOpKind.Ring)).toBe(true);
    expect(kinds.has(PaintOpKind.Triangles)).toBe(true);
  });

  test("invokes scrollOffsetOf for scrollable View", () => {
    const { root } = renderHeadless(
      View({
        style: { width: 100, height: 100, overflow: "scroll" },
        children: [View({ style: { width: 50, height: 200 } })],
      }),
      { width: 100, height: 100 }
    );
    expect(root.children).toHaveLength(1);
  });

  test("default getImageSize returns null when invoked by layoutFlex", async () => {
    const origLayoutFlex = realLayout.layoutFlex;
    let imageSizeResult: unknown = "unset";
    await mock.module("@vulcania/layout", () => ({
      ...realLayout,
      layoutFlex: (params: Parameters<typeof origLayoutFlex>[0]) => {
        imageSizeResult = params.ctx.getImageSize("test.png");
        return origLayoutFlex(params);
      },
    }));
    try {
      // @ts-expect-error -- query string busts Bun's module cache to bind mocked layoutFlex
      const mod = (await import("./harness.ts?mock-img=1")) as typeof import("./harness.ts");
      mod.renderHeadless(Image({ src: "test.png" }), {
        width: 100,
        height: 100,
      });
      expect(imageSizeResult).toBeNull();
    } finally {
      await mock.module("@vulcania/layout", () => ({
        ...realLayout,
        layoutFlex: origLayoutFlex,
      }));
    }
  });
});
