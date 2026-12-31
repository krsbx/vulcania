import { describe, expect, it } from "bun:test";
import type { LayoutNode } from "@vulcania/layout";
import { snapshotWindow } from "./snapshot.ts";
import type { InspectableWindow } from "./types.ts";

function makeNode(overrides: {
  stableId: number;
  type: string;
  screenX: number;
  screenY: number;
  width: number;
  height: number;
  props?: Record<string, unknown>;
  key?: unknown;
  children?: LayoutNode[];
}): LayoutNode {
  return {
    stableId: overrides.stableId,
    screenX: overrides.screenX,
    screenY: overrides.screenY,
    width: overrides.width,
    height: overrides.height,
    widget: {
      type: overrides.type,
      props: overrides.props ?? {},
      ...(overrides.key !== undefined ? { key: overrides.key } : {}),
    },
    children: overrides.children ?? [],
  } as unknown as LayoutNode;
}

function makeWindow(root: LayoutNode | null): InspectableWindow {
  return {
    id: 7,
    title: "Main",
    root,
    layoutIndex: new Map(),
    renderer: { stats: { drawCalls: 0, vertices: 0 } },
    font: { cacheSize: 0 },
    paintOverlay: null,
    pointer: {
      statesOf: () => ({
        hovered: false,
        pressed: false,
        active: false,
        focused: false,
        disabled: false,
        checked: false,
      }),
    },
    focus: { statesOf: () => ({ focused: false }) },
    stateStore: {} as InspectableWindow["stateStore"],
  };
}

describe("snapshotWindow", () => {
  it("returns null root before first layout", () => {
    expect(snapshotWindow(makeWindow(null))).toEqual({
      windowId: 7,
      title: "Main",
      root: null,
    });
  });

  it("serializes screen-space rects, optional text/font/key, and children recursively", () => {
    const childWithProps = makeNode({
      stableId: 2,
      type: "Label",
      screenX: 12,
      screenY: 24,
      width: 80,
      height: 20,
      props: { text: "Hello", font: "Inter" },
      key: "greeting",
    });
    const childWithNonStrings = makeNode({
      stableId: 3,
      type: "Box",
      screenX: 12,
      screenY: 48,
      width: 40,
      height: 10,
      props: { text: 123, font: null },
    });
    const root = makeNode({
      stableId: 1,
      type: "Column",
      screenX: 0,
      screenY: 0,
      width: 200,
      height: 100,
      children: [childWithProps, childWithNonStrings],
    });

    const snapshot = snapshotWindow(makeWindow(root));

    expect(snapshot).toEqual({
      windowId: 7,
      title: "Main",
      root: {
        stableId: 1,
        type: "Column",
        rect: { x: 0, y: 0, w: 200, h: 100 },
        children: [
          {
            stableId: 2,
            type: "Label",
            rect: { x: 12, y: 24, w: 80, h: 20 },
            text: "Hello",
            font: "Inter",
            key: "greeting",
            children: [],
          },
          {
            stableId: 3,
            type: "Box",
            rect: { x: 12, y: 48, w: 40, h: 10 },
            children: [],
          },
        ],
      },
    });
  });
});
