import { describe, expect, test } from "bun:test";
import { WidgetType } from "@vulcania/layout";
import { Custom } from "./custom.ts";

describe("Custom", () => {
  test("creates Custom descriptor with paint callback, style, key, and handlers", () => {
    const paint = (): void => {};
    const onPointerDown = (): void => {};
    const widget = Custom({
      paint,
      style: { width: 64, height: 32 },
      key: "raw",
      onPointerDown,
    });

    expect(widget.type).toBe(WidgetType.Custom);
    expect(widget.key).toBe("raw");
    expect(widget.props["paint"]).toBe(paint);
    expect(widget.style).toEqual({ width: 64, height: 32 });
    expect(widget.onPointerDown).toBe(onPointerDown);
  });
});
