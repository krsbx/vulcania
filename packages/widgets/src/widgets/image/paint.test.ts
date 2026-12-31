import { STATES_NONE } from "@vulcania/core";
import type { TextureDrawOptions } from "@vulcania/gpu";
import { type LayoutNode, WidgetType } from "@vulcania/layout";
import type { PaintContext, Painter } from "@vulcania/paint";
import { describe, expect, test } from "bun:test";
import { paintImage } from "./paint.ts";

function makeCtx(drawn: TextureDrawOptions[]): PaintContext {
  const gpu = {
    drawTexture: (opts: TextureDrawOptions): void => {
      drawn.push(opts);
    },
  } as unknown as Painter;

  return {
    gpu,
    font: { draw: () => {} },
    statesOf: () => STATES_NONE,
    painters: new Map(),
  };
}

describe("paintImage", () => {
  test("no-ops when texture prop is absent", () => {
    const drawn: TextureDrawOptions[] = [];
    const node: LayoutNode = {
      stableId: 1,
      widget: { type: WidgetType.Image, props: { src: "missing.png" } },
      x: 0,
      y: 0,
      screenX: 10,
      screenY: 20,
      width: 50,
      height: 40,
      children: [],
    };

    paintImage(makeCtx(drawn), node, {}, STATES_NONE);
    expect(drawn).toHaveLength(0);
  });

  test("draws texture at node screen bounds", () => {
    const drawn: TextureDrawOptions[] = [];
    const fakeTexture = { id: 1 } as unknown as TextureDrawOptions["texture"];
    const node: LayoutNode = {
      stableId: 1,
      widget: {
        type: WidgetType.Image,
        props: { src: "ok.png", texture: fakeTexture },
      },
      x: 0,
      y: 0,
      screenX: 10,
      screenY: 20,
      width: 50,
      height: 40,
      children: [],
    };

    paintImage(makeCtx(drawn), node, {}, STATES_NONE);
    expect(drawn).toEqual([
      { texture: fakeTexture, x: 10, y: 20, w: 50, h: 40 },
    ]);
  });
});
