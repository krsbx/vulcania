import { Metrics, Palette } from "@vulcania/core";
import { WidgetType } from "@vulcania/layout";
import { describe, expect, test } from "bun:test";
import { Button } from "./button.ts";
import { Label } from "./label.ts";

describe("Button", () => {
  test("applies default dimensions, colors, and focusable state", () => {
    const child = Label({ text: "Click" });
    const btn = Button({ children: [child], key: "submit" });

    expect(btn.type).toBe(WidgetType.Button);
    expect(btn.key).toBe("submit");
    expect(btn.children).toEqual([child]);
    expect(btn.style?.width).toBe(Metrics.buttonWidth);
    expect(btn.style?.height).toBe(Metrics.buttonHeight);
    expect(btn.style?.backgroundColor).toBe(Palette.surface);
    expect(btn.style?.focusable).toBe(true);
    expect(btn.style?._hover?.backgroundColor).toBe(Palette.surfaceHover);
    expect(btn.style?._active?.backgroundColor).toBe(Palette.surfaceActive);
  });

  test("disabled button is not focusable and preserves user style overrides", () => {
    const btn = Button({
      disabled: true,
      style: {
        width: 160,
        _hover: { backgroundColor: "#112233" },
        _active: { backgroundColor: "#445566" },
      },
    });

    expect(btn.props["disabled"]).toBe(true);
    expect(btn.style?.focusable).toBe(false);
    expect(btn.style?.width).toBe(160);
    expect(btn.style?._hover?.backgroundColor).toBe("#112233");
    expect(btn.style?._active?.backgroundColor).toBe("#445566");
  });
});
