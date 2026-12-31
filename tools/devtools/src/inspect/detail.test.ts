import { describe, expect, it } from "bun:test";
import { StateStore } from "@vulcania/core";
import type { LayoutNode } from "@vulcania/layout";
import { nodeDetail } from "./detail.ts";
import type { InspectableWindow } from "./types.ts";

function makeWindow(nodes: Map<number, LayoutNode>): InspectableWindow {
  return {
    id: 7,
    title: "Test",
    root: null,
    layoutIndex: nodes,
    renderer: { stats: { drawCalls: 0, vertices: 0 } },
    font: { cacheSize: 0 },
    paintOverlay: null,
    pointer: {
      statesOf: () => ({
        hovered: true,
        pressed: false,
        focused: false,
        checked: false,
        disabled: false,
      }),
    },
    focus: {
      statesOf: () => ({ focused: true }),
    },
    stateStore: new StateStore(),
  };
}

describe("nodeDetail", () => {
  it("returns null when stableId is missing", () => {
    const win = makeWindow(new Map());
    expect(nodeDetail(win, 999)).toBeNull();
  });

  it("returns node detail with folded states, props, and JSON-safe style", () => {
    const node = {
      screenX: 10,
      screenY: 20,
      width: 100,
      height: 40,
      children: [{}, {}],
      widget: {
        type: "button",
        key: "btn-1",
        props: { text: "Click", font: "Inter" },
        style: {
          background: "#123456",
          onDraw: () => {},
        },
      },
    } as unknown as LayoutNode;

    const win = makeWindow(new Map([[42, node]]));
    const detail = nodeDetail(win, 42);

    expect(detail).toEqual({
      stableId: 42,
      windowId: 7,
      type: "button",
      key: "btn-1",
      text: "Click",
      font: "Inter",
      rect: { x: 10, y: 20, w: 100, h: 40 },
      states: {
        hovered: true,
        pressed: false,
        focused: true,
        checked: false,
        disabled: false,
      },
      style: { background: "#123456" },
      childCount: 2,
    });
  });

  it("omits optional text/font and defaults key to null and style to {}", () => {
    const node = {
      screenX: 0,
      screenY: 0,
      width: 50,
      height: 50,
      children: [],
      widget: {
        type: "box",
        props: { text: 123 },
      },
    } as unknown as LayoutNode;

    const win = makeWindow(new Map([[1, node]]));
    const detail = nodeDetail(win, 1);

    expect(detail).not.toBeNull();
    expect(detail?.key).toBeNull();
    expect("text" in detail!).toBe(false);
    expect("font" in detail!).toBe(false);
    expect(detail?.style).toEqual({});
    expect(detail?.childCount).toBe(0);
  });
});
