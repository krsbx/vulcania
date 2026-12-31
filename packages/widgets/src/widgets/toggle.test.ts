import { Palette } from "@vulcania/core";
import { WidgetType } from "@vulcania/layout";
import { describe, expect, test } from "bun:test";
import { Toggle } from "./toggle.ts";

describe("Toggle", () => {
  test("applies pill track defaults and checked style", () => {
    const toggle = Toggle({ checked: true, key: "dark" });

    expect(toggle.type).toBe(WidgetType.Toggle);
    expect(toggle.key).toBe("dark");
    expect(toggle.props["checked"]).toBe(true);
    expect(toggle.style?.width).toBe(48);
    expect(toggle.style?.height).toBe(24);
    expect(toggle.style?.borderRadius).toBe(24);
    expect(toggle.style?._checked?.backgroundColor).toBe(Palette.accent);
  });
});
