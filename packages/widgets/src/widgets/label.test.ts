import { PointerEvents, type TextStyle, WidgetType } from "@vulcania/layout";
import { describe, expect, test } from "bun:test";
import { Label } from "./label.ts";

describe("Label", () => {
  test("forwards text, font, style and sets pointerEvents None", () => {
    const label = Label({
      text: "Hello",
      font: "mono",
      style: { color: "#ffffff" },
      key: "greeting",
    });

    expect(label.type).toBe(WidgetType.Label);
    expect(label.props).toEqual({ text: "Hello", font: "mono" });
    expect(label.style?.pointerEvents).toBe(PointerEvents.None);
    expect((label.style as TextStyle | undefined)?.color).toBe("#ffffff");
    expect(label.key).toBe("greeting");
  });
});
