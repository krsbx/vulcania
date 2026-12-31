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

  test("createDragValueHandler writes uncontrolled store value on change", () => {
    const store = new StateStore();
    const seen: number[] = [];
    const handler = createDragValueHandler({
      value: undefined,
      defaultValue: 10,
      positionToValue: () => 40,
      onHandle: () => false,
      onChange: (v) => {
        seen.push(v);
      },
    });

    handler.onClick(makePointer({ stateStore: store, stableId: 9 }));
    expect(seen).toEqual([40]);
    expect(store.stateFor({ stableId: 9, initial: 0 })).toBe(40);
  });

  test("createRangeDragValueHandler handles high handle hit, vertical center, high nearest, and dedupe", () => {
    const node = makeNode();
    const store = new StateStore();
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

    // Directly on high handle (ratio 0.8 on width 200) -> no jump on click.
    const highX = 0.8 * (200 - 16) + 8;
    handler.onClick(makePointer({ x: highX, y: 12, node, stateStore: store, stableId: 10 }));
    expect(seen).toHaveLength(0);

    // Near high handle (not on it) -> picks high handle and jumps.
    handler.onClick(makePointer({ x: 185, y: 12, node, stateStore: store, stableId: 10 }));
    expect(seen).toHaveLength(1);
    // Repeated click at same spot -> deduped.
    handler.onClick(makePointer({ x: 185, y: 12, node, stateStore: store, stableId: 10 }));
    expect(seen).toHaveLength(1);

    // Vertical track click picks nearest handle using vertical center calculation.
    const vertNode: LayoutNode = { ...node, width: 24, height: 200 };
    const vertSeen: Array<[number, number]> = [];
    const vertHandler = createRangeDragValueHandler({
      value: [20, 80],
      min: 0,
      max: 100,
      isVertical: true,
      onChange: (v) => {
        vertSeen.push(v);
      },
    });
    vertHandler.onClick(
      makePointer({ x: 12, y: 10, node: vertNode, stateStore: store, stableId: 11 })
    );
    expect(vertSeen).toHaveLength(1);
  });
});
