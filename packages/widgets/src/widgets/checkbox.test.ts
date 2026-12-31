import { Metrics, Palette } from "@vulcania/core";
import { WidgetType } from "@vulcania/layout";
import { describe, expect, test } from "bun:test";
import { Checkbox } from "./checkbox.ts";

describe("Checkbox", () => {
  test("applies defaults and forwards checked/tickSize/disabled", () => {
    const cb = Checkbox({ checked: true, tickSize: 0.4, key: "agree" });

    expect(cb.type).toBe(WidgetType.Checkbox);
    expect(cb.key).toBe("agree");
    expect(cb.props["checked"]).toBe(true);
    expect(cb.props["tickSize"]).toBe(0.4);
    expect(cb.style?.width).toBe(Metrics.controlSize);
    expect(cb.style?.height).toBe(Metrics.controlSize);
    expect(cb.style?.focusable).toBe(true);
    expect(cb.style?._checked?.backgroundColor).toBe(Palette.accent);

    const disabled = Checkbox({ disabled: true });
    expect(disabled.style?.focusable).toBe(false);
  });
});
