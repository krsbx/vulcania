import { AnimationManager } from "@vulcania/animation";
import { StateStore } from "@vulcania/core";
import type { Rect } from "@vulcania/gpu";
import { type LayoutNode, Overflow, WidgetType } from "@vulcania/layout";
import { describe, expect, test } from "bun:test";
import {
  effectiveStatesFor,
  type PaintContext,
  type Painter,
  paintTree,
  resolveFont,
  type TextPainter,
} from "./paint.ts";

function makeNode(
  overrides: Partial<LayoutNode> & {
    type?: string;
    props?: Record<string, unknown>;
    style?: LayoutNode["widget"]["style"];
  } = {}
): LayoutNode {
  const { type = WidgetType.View, props = {}, style = {}, ...rest } = overrides;
  return {
    stableId: 1,
    widget: { type, props, style },
    children: [],
    x: 0,
    y: 0,
    width: 100,
    height: 50,
    screenX: 10,
    screenY: 20,
    ...rest,
  };
}

function makePainterLog(): {
  gpu: Painter;
  log: string[];
  clips: Rect[];
} {
  const log: string[] = [];
  const clips: Rect[] = [];
  const gpu: Painter = {
    fillRect: () => log.push("rect"),
    fillRoundedRect: () => log.push("roundedRect"),
    fillArc: () => log.push("arc"),
    fillRing: () => log.push("ring"),
    fillTriangles: () => log.push("triangles"),
    drawTexture: () => log.push("texture"),
    pushClip: (clip) => {
      clips.push(clip);
      log.push("pushClip");
    },
    popClip: () => log.push("popClip"),
  };
  return { gpu, log, clips };
}

const dummyFont: TextPainter = {
  draw: () => {},
};

const altFont: TextPainter = {
  draw: () => {},
};

describe("resolveFont", () => {
  test("returns default font when widget has no font prop or no lookup", () => {
    const { gpu } = makePainterLog();
    const ctx: PaintContext = { gpu, font: dummyFont, painters: new Map() };

    expect(resolveFont(ctx, makeNode())).toBe(dummyFont);
    expect(resolveFont(ctx, makeNode({ props: { font: "mono" } }))).toBe(
      dummyFont
    );
  });

  test("resolves named font via ctx.fonts and falls back on undefined", () => {
    const { gpu } = makePainterLog();
    const ctx: PaintContext = {
      gpu,
      font: dummyFont,
      fonts: (name) => (name === "mono" ? altFont : undefined),
      painters: new Map(),
    };

    expect(resolveFont(ctx, makeNode({ props: { font: "mono" } }))).toBe(
      altFont
    );
    expect(resolveFont(ctx, makeNode({ props: { font: "missing" } }))).toBe(
      dummyFont
    );
  });
});

describe("effectiveStatesFor edge cases", () => {
  test("Toggle uses store-backed checked flag", () => {
    const store = new StateStore();
    const states = effectiveStatesFor(
      { stateStore: store },
      makeNode({ type: WidgetType.Toggle, props: { defaultChecked: true } })
    );
    expect(states.checked).toBe(true);
  });

  test("Radio without name or without stateStore returns unchecked", () => {
    const store = new StateStore();
    expect(
      effectiveStatesFor(
        { stateStore: store },
        makeNode({ type: WidgetType.Radio, props: { value: "a" } })
      ).checked
    ).toBe(false);
    expect(
      effectiveStatesFor(
        {},
        makeNode({
          type: WidgetType.Radio,
          props: { name: "g", value: "a", groupDefaultValue: "a" },
        })
      ).checked
    ).toBe(false);
    expect(
      effectiveStatesFor(
        { stateStore: store },
        makeNode({
          type: WidgetType.Radio,
          props: { name: "g2", value: "a" },
        })
      ).checked
    ).toBe(false);
    expect(
      effectiveStatesFor(
        { stateStore: store },
        makeNode({
          type: WidgetType.Radio,
          props: { name: "g3", value: "a", groupDefaultValue: "a" },
        })
      ).checked
    ).toBe(true);
  });
});

describe("paintTree", () => {
  test("paints in order: shadow -> border -> background -> painter -> children", () => {
    const { gpu, log, clips } = makePainterLog();
    const child = makeNode({
      stableId: 2,
      style: { backgroundColor: "#00ff00" },
    });
    const root = makeNode({
      stableId: 1,
      style: {
        boxShadow: { blur: 4, color: "#000000" },
        borderWidth: 2,
        borderColor: "#ffffff",
        backgroundColor: "#ff0000",
        overflow: Overflow.Scroll,
      },
      children: [child],
    });

    const ctx: PaintContext = {
      gpu,
      font: dummyFont,
      painters: new Map([[WidgetType.View, () => log.push("painter")]]),
    };

    paintTree(ctx, root);

    expect(log).toEqual([
      "roundedRect",
      "roundedRect",
      "roundedRect",
      "roundedRect",
      "rect",
      "rect",
      "painter",
      "pushClip",
      "rect",
      "painter",
      "popClip",
    ]);
    expect(clips).toEqual([{ x: 10, y: 20, w: 100, h: 50 }]);
  });

  test("applies animationManager overlay when style has transition", () => {
    const { gpu } = makePainterLog();
    const anim = new AnimationManager();
    let seenBg: string | undefined;

    const root = makeNode({
      stableId: 9,
      style: {
        backgroundColor: "#ff0000",
        transition: { duration: 200 },
      },
    });

    const ctx: PaintContext = {
      gpu,
      font: dummyFont,
      animationManager: anim,
      painters: new Map([
        [WidgetType.View, (_c, _n, style) => (seenBg = style.backgroundColor)],
      ]),
    };

    paintTree(ctx, root);
    expect(seenBg).toBe("#ff0000");
  });
});
