import { type PointerPayload, StateStore } from "@vulcania/core";
import { type LayoutNode, WidgetType } from "@vulcania/layout";
import { describe, expect, test } from "bun:test";
import { createDragValueHandler, createRangeDragValueHandler } from "./drag.ts";

function makeNode(): LayoutNode {
  return {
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
}

function makePointer(overrides: Partial<PointerPayload> = {}): PointerPayload {
  return {
    x: 100,
    y: 12,
    button: 1,
    count: 1,
    captured: false,
    node: makeNode(),
    stableId: 1,
    ...overrides,
  };
}

describe("slider/drag", () => {
  test("createDragValueHandler dedupes repeated values and ignores disabled", () => {
    const changes: number[] = [];
    const handler = createDragValueHandler({
      value: 10,
      positionToValue: () => 50,
      onHandle: () => false,
      onChange: (v) => {
        changes.push(v);
      },
    });

    handler.onClick(makePointer());
    handler.onClick(makePointer());
    expect(changes).toEqual([50]);

    const disabledChanges: number[] = [];
    const disabled = createDragValueHandler({
      disabled: true,
      value: 10,
      positionToValue: () => 50,
      onHandle: () => false,
      onChange: (v) => {
        disabledChanges.push(v);
      },
    });
    disabled.onPointerDown(makePointer());
    expect(disabledChanges).toEqual([]);
  });

  test("createRangeDragValueHandler updates uncontrolled store on track click", () => {
    const store = new StateStore();
    const seen: Array<[number, number]> = [];
    const handler = createRangeDragValueHandler({
      value: undefined,
      defaultValue: [20, 80],
      min: 0,
      max: 100,
      isVertical: false,
      onChange: (v) => {
        seen.push(v);
      },
    });

    handler.onClick(makePointer({ x: 100, stateStore: store, stableId: 4 }));
    expect(seen).toHaveLength(1);
    expect(seen[0]![0]).toBeGreaterThan(20);
    expect(seen[0]![1]).toBe(80);
  });

  test("createRangeDragValueHandler handles controlled value without store", () => {
    const seen: Array<[number, number]> = [];
    const handler = createRangeDragValueHandler({
      value: [20, 80],
      min: 0,
      max: 100,
      isVertical: false,
      onChange: (v) => {
        seen.push(v);
      },
    });

    handler.onClick(makePointer({ x: 100, stableId: 7 }));
    expect(seen).toHaveLength(1);
    expect(seen[0]![0]).toBeGreaterThan(20);
    expect(seen[0]![1]).toBe(80);
  });

  test("createRangeDragValueHandler falls back to [min, max] when uncontrolled without defaultValue", () => {
    const seen: Array<[number, number]> = [];
    const handler = createRangeDragValueHandler({
      value: undefined,
      min: 0,
      max: 100,
      isVertical: false,
      onChange: (v) => {
        seen.push(v);
      },
    });

    handler.onClick(makePointer({ x: 100, stableId: 8 }));
    expect(seen).toHaveLength(1);
  });
});
