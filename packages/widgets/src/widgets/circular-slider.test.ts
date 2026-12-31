import { describe, expect, test } from "bun:test";
import { KeyCode, Metrics, Palette, StateStore } from "@vulcania/core";
import { PointerEvents, WidgetType, type LayoutNode } from "@vulcania/layout";
import { CircularSlider } from "./circular-slider.ts";
import {
  DEFAULT_CIRCULAR_SIZE,
  DEFAULT_CIRCULAR_THICKNESS,
  HANDLE_SIZE,
} from "./slider/geometry.ts";

function makeNode(widget: ReturnType<typeof CircularSlider>): LayoutNode {
  return {
    widget,
    stableId: 1,
    x: 0,
    y: 0,
    screenX: 0,
    screenY: 0,
    width: DEFAULT_CIRCULAR_SIZE,
    height: DEFAULT_CIRCULAR_SIZE,
    children: [],
  };
}

describe("CircularSlider", () => {
  test("applies default geometry, styles, and focusability", () => {
    const slider = CircularSlider({ defaultValue: 25, key: "dial" });

    expect(slider.type).toBe(WidgetType.CircularSlider);
    expect(slider.key).toBe("dial");
    expect(slider.props["min"]).toBe(0);
    expect(slider.props["max"]).toBe(100);
    expect(slider.props["size"]).toBe(DEFAULT_CIRCULAR_SIZE);
    expect(slider.props["thickness"]).toBe(DEFAULT_CIRCULAR_THICKNESS);
    expect(slider.props["trackStyle"]).toMatchObject({
      backgroundColor: Palette.surfaceActive,
    });
    expect(slider.props["filledStyle"]).toMatchObject({
      backgroundColor: Palette.accent,
    });
    expect(slider.props["handleStyle"]).toMatchObject({
      backgroundColor: Palette.surface,
      borderWidth: Metrics.borderWidth,
      borderColor: Palette.border,
      borderRadius: HANDLE_SIZE / 2,
    });
    expect(slider.style?.width).toBe(DEFAULT_CIRCULAR_SIZE);
    expect(slider.style?.height).toBe(DEFAULT_CIRCULAR_SIZE);
    expect(slider.style?.backgroundColor).toBe("transparent");
    expect(slider.style?.focusable).toBe(true);
    expect(slider.style?.pointerEvents).toBe(PointerEvents.Auto);
  });

  test("disabled slider is not focusable", () => {
    const slider = CircularSlider({ disabled: true, size: 64, thickness: 0.2 });

    expect(slider.props["disabled"]).toBe(true);
    expect(slider.props["size"]).toBe(64);
    expect(slider.props["thickness"]).toBe(0.2);
    expect(slider.style?.width).toBe(64);
    expect(slider.style?.height).toBe(64);
    expect(slider.style?.focusable).toBe(false);
  });

  test("invokes user pointer and key handlers alongside slider handlers", () => {
    const calls: string[] = [];
    const changes: number[] = [];
    const slider = CircularSlider({
      value: 50,
      min: 0,
      max: 100,
      step: 10,
      onChange: (v) => changes.push(v),
      onClick: () => calls.push("click"),
      onPointerDown: () => calls.push("down"),
      onPointerMove: () => calls.push("move"),
      onKeyDown: () => calls.push("key"),
    });

    const node = makeNode(slider);
    const stateStore = new StateStore();

    slider.onClick?.({
      x: 48,
      y: 24,
      button: 1,
      count: 1,
      captured: false,
      node,
      stableId: 1,
      stateStore,
    });
    slider.onPointerDown?.({
      x: 48,
      y: 24,
      button: 1,
      count: 1,
      captured: false,
      node,
      stableId: 1,
      stateStore,
    });
    slider.onPointerMove?.({
      x: 24,
      y: 48,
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
    expect(changes).toContain(60);
  });
});
