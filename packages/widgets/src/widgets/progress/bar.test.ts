import {
  PointerEvents,
  ProgressBarOrientation,
  ProgressDirection,
  ProgressType,
  WidgetType,
} from "@vulcania/layout";
import { describe, expect, test } from "bun:test";
import { ProgressBar } from "./bar.ts";

describe("ProgressBar", () => {
  test("applies horizontal/vertical defaults and stepGap", () => {
    const hBar = ProgressBar({ value: 40 });
    expect(hBar.type).toBe(WidgetType.ProgressBar);
    expect(hBar.style?.pointerEvents).toBe(PointerEvents.None);
    expect(hBar.style?.width).toBe(48);
    expect(hBar.style?.height).toBe(4);
    expect(hBar.props["type"]).toBe(ProgressType.Determinate);
    expect(hBar.props["stepGap"]).toBe(2);

    const vBar = ProgressBar({
      orientation: ProgressBarOrientation.Vertical,
      direction: ProgressDirection.Backward,
      steps: 4,
    });
    expect(vBar.style?.width).toBe(4);
    expect(vBar.style?.height).toBe(48);
    expect(vBar.props["type"]).toBe(ProgressType.Indeterminate);
    expect(vBar.props["direction"]).toBe(ProgressDirection.Backward);
  });
});
