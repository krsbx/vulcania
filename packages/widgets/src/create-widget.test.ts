import { type PointerPayload, StateStore } from "@vulcania/core";
import { type LayoutNode, ProgressType, WidgetType } from "@vulcania/layout";
import { describe, expect, test } from "bun:test";
import { createCheckedClickHandler, createWidget } from "./create-widget.ts";

function makePayload(overrides: Partial<PointerPayload> = {}): PointerPayload {
  const node: LayoutNode = {
    stableId: 1,
    widget: { type: WidgetType.Checkbox, props: {} },
    x: 0,
    y: 0,
    screenX: 0,
    screenY: 0,
    width: 20,
    height: 20,
    children: [],
  };
  return {
    x: 5,
    y: 5,
    button: 1,
    count: 1,
    captured: false,
    node,
    stableId: 1,
    ...overrides,
  };
}

describe("createWidget", () => {
  test("descriptor type wins over a handler/prop named type", () => {
    const widget = createWidget({
      type: WidgetType.ProgressBar,
      props: { value: 50 },
      handlers: { type: ProgressType.Determinate } as Record<string, unknown>,
    });

    expect(widget.type).toBe(WidgetType.ProgressBar);
    expect(widget.props).toEqual({ value: 50 });
  });

  test("forwards style, children, key, and handlers", () => {
    const onClick = (): void => {};
    const child = createWidget({
      type: WidgetType.Label,
      props: { text: "hi" },
      handlers: {},
    });
    const widget = createWidget({
      type: WidgetType.View,
      props: {},
      style: { width: 100 },
      children: [child],
      key: "root",
      handlers: { onClick },
    });

    expect(widget.style).toEqual({ width: 100 });
    expect(widget.children).toEqual([child]);
    expect(widget.key).toBe("root");
    expect(widget.onClick).toBe(onClick);
  });
});

describe("createCheckedClickHandler", () => {
  test("controlled mode calls onClick then onCheckedChange with flipped value", () => {
    const calls: string[] = [];
    const handler = createCheckedClickHandler({
      checked: false,
      onClick: () => {
        calls.push("click");
      },
      onCheckedChange: (next) => {
        calls.push(`change:${String(next)}`);
      },
    });

    handler(makePayload());
    expect(calls).toEqual(["click", "change:true"]);
  });

  test("disabled calls onClick but does not call onCheckedChange or mutate store", () => {
    const store = new StateStore();
    let clicked = false;
    let changed = false;
    const handler = createCheckedClickHandler({
      disabled: true,
      defaultChecked: false,
      onClick: () => {
        clicked = true;
      },
      onCheckedChange: () => {
        changed = true;
      },
    });

    handler(makePayload({ stateStore: store, stableId: 7 }));
    expect(clicked).toBe(true);
    expect(changed).toBe(false);
    expect(store.stateFor<boolean>({ stableId: 7, initial: false })).toBe(
      false
    );
  });

  test("uncontrolled mode toggles state in store starting from defaultChecked", () => {
    const store = new StateStore();
    const seen: boolean[] = [];
    const handler = createCheckedClickHandler({
      defaultChecked: true,
      onCheckedChange: (next) => {
        seen.push(next);
      },
    });

    const payload = makePayload({ stateStore: store, stableId: 9 });
    handler(payload);
    handler(payload);

    expect(seen).toEqual([false, true]);
    expect(store.stateFor<boolean>({ stableId: 9, initial: false })).toBe(true);
  });

  test("uncontrolled mode without stateStore is a safe no-op", () => {
    let changed = false;
    const handler = createCheckedClickHandler({
      defaultChecked: false,
      onCheckedChange: () => {
        changed = true;
      },
    });

    handler(makePayload({ stateStore: undefined }));
    expect(changed).toBe(false);
  });
});
