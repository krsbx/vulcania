import { WidgetType } from "@vulcania/layout";
import { describe, expect, test } from "bun:test";
import { widgetPainters } from "./painters.ts";

describe("widgetPainters registry", () => {
  test("registers a painter function for every painted WidgetType", () => {
    const expected: WidgetType[] = [
      WidgetType.Label,
      WidgetType.Image,
      WidgetType.ProgressBar,
      WidgetType.CircularProgress,
      WidgetType.Meter,
      WidgetType.Checkbox,
      WidgetType.Toggle,
      WidgetType.Radio,
      WidgetType.SliderBar,
      WidgetType.RangeSlider,
      WidgetType.CircularSlider,
      WidgetType.TextInput,
      WidgetType.TextArea,
      WidgetType.Canvas,
      WidgetType.Custom,
    ];

    expect(widgetPainters.size).toBe(expected.length);
    for (const type of expected) {
      expect(typeof widgetPainters.get(type)).toBe("function");
    }
  });
});
