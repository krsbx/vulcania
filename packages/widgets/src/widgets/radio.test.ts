import { Metrics, Palette } from "@vulcania/core";
import { WidgetType } from "@vulcania/layout";
import { describe, expect, test } from "bun:test";
import { Radio } from "./radio.ts";

describe("Radio", () => {
  test("applies circular defaults and forwards radio props", () => {
    const radio = Radio({
      value: "opt-a",
      selected: true,
      dotSize: 0.6,
      label: "Option A",
      key: "a",
    });

    expect(radio.type).toBe(WidgetType.Radio);
    expect(radio.key).toBe("a");
    expect(radio.props["value"]).toBe("opt-a");
    expect(radio.props["selected"]).toBe(true);
    expect(radio.props["dotSize"]).toBe(0.6);
    expect(radio.props["label"]).toBe("Option A");
    expect(radio.style?.width).toBe(Metrics.controlSize);
    expect(radio.style?.height).toBe(Metrics.controlSize);
    expect(radio.style?.borderRadius).toBe(Metrics.controlSize / 2);
    expect(radio.style?.focusable).toBe(true);
    expect(radio.style?._checked?.borderColor).toBe(Palette.accent);

    expect(Radio({ value: "b", disabled: true }).style?.focusable).toBe(false);
  });
});
