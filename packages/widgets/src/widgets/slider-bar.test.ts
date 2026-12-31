import { describe, expect, test } from "bun:test";
import { KeyCode, Metrics, Palette, StateStore } from "@vulcania/core";
import {
  PointerEvents,
  ProgressBarOrientation,
  WidgetType,
  type LayoutNode,
} from "@vulcania/layout";
import { HANDLE_SIZE, TRACK_THICKNESS } from "./slider/geometry.ts";
import { SliderBar } from "./slider-bar.ts";

function makeNode(
  widget: ReturnType<typeof SliderBar>,
  width: number,
  height: number
): LayoutNode {
  return {
    widget,
    stableId: 1,
    x: 0,
    y: 0,
    screenX: 0,
    screenY: 0,
    width,
    height,
    children: [],
  };
}

describe("SliderBar", () => {
  test("applies horizontal defaults and control styles", () => {
    const slider = SliderBar({ defaultValue: 30, key: "vol" });

    expect(slider.type).toBe(WidgetType.SliderBar);
    expect(slider.key).toBe("vol");
    expect(slider.props["min"]).toBe(0);
    expect(slider.props["max"]).toBe(100);
    expect(slider.props["orientation"]).toBe(ProgressBarOrientation.Horizontal);
    expect(slider.props["trackStyle"]).toMatchObject({
      backgroundColor: Palette.surfaceActive,
      borderRadius: TRACK_THICKNESS / 2,
    });
    expect(slider.props["filledStyle"]).toMatchObject({
      backgroundColor: Palette.accent,
      borderRadius: TRACK_THICKNESS / 2,
    });
    expect(slider.props["handleStyle"]).toMatchObject({
      backgroundColor: Palette.surface,
      borderWidth: Metrics.borderWidth,
      borderColor: Palette.border,
      borderRadius: HANDLE_SIZE / 2,
    });
    expect(slider.style?.width).toBe(200);
    expect(slider.style?.height).toBe(24);
    expect(slider.style?.backgroundColor).toBe("transparent");
    expect(slider.style?.focusable).toBe(true);
    expect(slider.style?.pointerEvents).toBe(PointerEvents.Auto);
  });

  test("swaps dimensions for vertical orientation and disables focus when disabled", () => {
    const slider = SliderBar({
      orientation: ProgressBarOrientation.Vertical,
      disabled: true,
    });

    expect(slider.props["orientation"]).toBe(ProgressBarOrientation.Vertical);
    expect(slider.style?.width).toBe(24);
    expect(slider.style?.height).toBe(200);
    expect(slider.style?.focusable).toBe(false);
  });

  test("invokes user pointer and key handlers alongside slider handlers", () => {
    const calls: string[] = [];
    const changes: number[] = [];
    const slider = SliderBar({
      value: 50,
      min: 0,
      max: 100,
      step: 5,
      onChange: (v) => changes.push(v),
      onClick: () => calls.push("click"),
      onPointerDown: () => calls.push("down"),
      onPointerMove: () => calls.push("move"),
      onKeyDown: () => calls.push("key"),
    });

    const node = makeNode(slider, 200, 24);
    const stateStore = new StateStore();

    slider.onClick?.({
      x: 100,
      y: 12,
      button: 1,
      count: 1,
      captured: false,
      node,
      stableId: 1,
      stateStore,
    });
    slider.onPointerDown?.({
      x: 100,
      y: 12,
      button: 1,
      count: 1,
      captured: false,
      node,
      stableId: 1,
      stateStore,
    });
    slider.onPointerMove?.({
      x: 120,
      y: 12,
      button: 1,
      count: 0,
      captured: true,
      node,
      stableId: 1,
      stateStore,
    });
    slider.onKeyDown?.({
      key: KeyCode.Right,
      modifiers: 0,
      repeat: false,
      node,
      stableId: 1,
      stateStore,
    });

    expect(calls).toEqual(["click", "down", "move", "key"]);
    expect(changes).toContain(55);
  });
});
