import {
  KeyCode,
  KeyModifiers,
  type KeyPayload,
  StateStore,
} from "@vulcania/core";
import { RangeHandle } from "./drag.ts";
import { type LayoutNode, WidgetType } from "@vulcania/layout";
import { describe, expect, test } from "bun:test";
import {
  createRangeSliderKeyHandler,
  createSliderKeyHandler,
} from "./keyboard.ts";

function makeKey(
  key: KeyCode,
  overrides: Partial<KeyPayload> = {}
): KeyPayload {
  const node: LayoutNode = {
    stableId: 1,
    widget: { type: WidgetType.SliderBar, props: {} },
    x: 0,
    y: 0,
    screenX: 0,
    screenY: 0,
    width: 200,
    height: 24,
    children: [],
  };
  return {
    key,
    modifiers: 0,
    repeat: false,
    node,
    stableId: 1,
    ...overrides,
  };
}

describe("slider/keyboard", () => {
  test("createSliderKeyHandler handles Home, End, Shift step, and ignores other keys", () => {
    const seen: number[] = [];
    const handler = createSliderKeyHandler({
      value: 50,
      min: 0,
      max: 100,
      step: 2,
      onChange: (v) => {
        seen.push(v);
      },
    });

    handler(makeKey(KeyCode.Space));
    handler(makeKey(KeyCode.Home));
    handler(makeKey(KeyCode.End));
    handler(makeKey(KeyCode.Right, { modifiers: KeyModifiers.Shift }));
    expect(seen).toEqual([0, 100, 70]);
  });

  test("createRangeSliderKeyHandler updates active handle in uncontrolled store", () => {
    const store = new StateStore();
    const seen: Array<[number, number]> = [];
    const handler = createRangeSliderKeyHandler({
      value: undefined,
      defaultValue: [20, 80],
      min: 0,
      max: 100,
      step: 5,
      onChange: (v) => {
        seen.push(v);
      },
    });

    handler(makeKey(KeyCode.Space, { stateStore: store, stableId: 5 }));
    handler(makeKey(KeyCode.End, { stateStore: store, stableId: 5 }));
    handler(makeKey(KeyCode.Left, { stateStore: store, stableId: 5 }));

    expect(seen).toEqual([
      [20, 100],
      [20, 95],
    ]);
  });

  test("createRangeSliderKeyHandler updates Low handle with Home/Right/Up", () => {
    const store = new StateStore();
    store.setState({
      stableId: 6,
      value: { low: 20, high: 80, activeHandle: RangeHandle.Low },
    });
    const seen: Array<[number, number]> = [];
    const handler = createRangeSliderKeyHandler({
      value: undefined,
      defaultValue: [20, 80],
      min: 0,
      max: 100,
      step: 5,
      onChange: (v) => {
        seen.push(v);
      },
    });

    handler(makeKey(KeyCode.Home, { stateStore: store, stableId: 6 }));
    handler(makeKey(KeyCode.Right, { stateStore: store, stableId: 6 }));
    handler(makeKey(KeyCode.Up, { stateStore: store, stableId: 6 }));

    expect(seen).toEqual([
      [0, 80],
      [5, 80],
      [10, 80],
    ]);
  });

  test("createSliderKeyHandler decrements on Left/Down and writes uncontrolled store", () => {
    const store = new StateStore();
    const seen: number[] = [];
    const handler = createSliderKeyHandler({
      value: undefined,
      defaultValue: 50,
      min: 0,
      max: 100,
      step: 5,
      onChange: (v) => {
        seen.push(v);
      },
    });

    handler(makeKey(KeyCode.Left, { stateStore: store, stableId: 9 }));
    handler(makeKey(KeyCode.Down, { stateStore: store, stableId: 9 }));
    expect(seen).toEqual([45, 40]);
    expect(store.stateFor({ stableId: 9, initial: 0 })).toBe(40);
  });
});
