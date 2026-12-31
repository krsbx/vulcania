import { describe, expect, test } from "bun:test";
import { WidgetType } from "@vulcania/layout";
import type { SvgScene } from "@vulcania/tessellation";
import { Canvas } from "./canvas.ts";

describe("Canvas", () => {
  test("builds descriptor with draw, font, style, key, and handlers", () => {
    const draw = (): void => {};
    const onClick = (): void => {};
    const widget = Canvas({
      draw,
      font: "mono",
      style: { width: 120, height: 80 },
      key: "c1",
      onClick,
    });

    expect(widget.type).toBe(WidgetType.Canvas);
    expect(widget.key).toBe("c1");
    expect(widget.props["draw"]).toBe(draw);
    expect(widget.props["font"]).toBe("mono");
    expect(widget.props["scene"]).toBeUndefined();
    expect(widget.style).toEqual({ width: 120, height: 80 });
    expect(widget.onClick).toBe(onClick);
  });

  test("parses svg string into scene when scene prop is omitted", () => {
    const widget = Canvas({
      svg: '<svg width="10" height="20"><rect x="0" y="0" width="10" height="20"/></svg>',
    });

    const scene = widget.props["scene"] as SvgScene | undefined;
    expect(scene).toBeDefined();
    expect(scene?.width).toBe(10);
    expect(scene?.height).toBe(20);
  });

  test("prefers explicit scene prop over svg string", () => {
    const preParsed: SvgScene = {
      width: 5,
      height: 6,
      viewBox: null,
      items: [],
    };
    const widget = Canvas({
      scene: preParsed,
      svg: '<svg width="100" height="200"></svg>',
    });

    expect(widget.props["scene"]).toBe(preParsed);
  });
});
