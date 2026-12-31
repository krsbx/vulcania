import {
  PointerEvents,
  ProgressBarOrientation,
  ProgressDirection,
  WidgetType,
} from "@vulcania/layout";
import { describe, expect, test } from "bun:test";
import { Meter } from "./meter.ts";

describe("Meter", () => {
  test("applies horizontal and vertical defaults", () => {
    const h = Meter({ value: 40 });
    expect(h.type).toBe(WidgetType.Meter);
    expect(h.style?.pointerEvents).toBe(PointerEvents.None);
    expect(h.style?.width).toBe(48);
    expect(h.style?.height).toBe(4);
    expect(h.props["orientation"]).toBe(ProgressBarOrientation.Horizontal);
    expect(h.props["direction"]).toBe(ProgressDirection.Forward);

    const v = Meter({
      value: 40,
      orientation: ProgressBarOrientation.Vertical,
    });
    expect(v.style?.width).toBe(4);
    expect(v.style?.height).toBe(48);
  });
});
