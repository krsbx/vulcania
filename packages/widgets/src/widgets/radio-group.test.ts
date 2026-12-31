import {
  type PointerPayload,
  type ReconcilableWidget,
  StateStore,
} from "@vulcania/core";
import { FlexDirection, type LayoutNode, WidgetType } from "@vulcania/layout";
import { describe, expect, test } from "bun:test";
import { Label } from "./label.ts";
import { RadioGroup } from "./radio-group.ts";
import { Radio } from "./radio.ts";

function makePayload(overrides: Partial<PointerPayload> = {}): PointerPayload {
  const node: LayoutNode = {
    stableId: 1,
    widget: { type: WidgetType.Radio, props: {} },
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

describe("RadioGroup", () => {
  test("wraps labeled radios in a row, leaves non-Radio children untouched", () => {
    const header = Label({ text: "Pick one" });
    const group = RadioGroup({
      value: "b",
      direction: FlexDirection.Row,
      gap: 12,
      children: [
        header,
        Radio({ value: "a", label: "Alpha" }),
        Radio({ value: "b" }),
      ],
    });

    expect(group.style?.flexDirection).toBe(FlexDirection.Row);
    expect(group.style?.gap).toBe(12);
    expect(group.children?.[0]).toBe(header);

    const labeledRow = group.children![1]!;
    expect(labeledRow.type).toBe(WidgetType.View);
    expect(labeledRow.style?.flexDirection).toBe(FlexDirection.Row);
    expect(labeledRow.children?.[0]?.props["selected"]).toBe(false);
    expect(labeledRow.children?.[1]?.props["text"]).toBe("Alpha");

    const unlabeled = group.children![2]!;
    expect(unlabeled.type).toBe(WidgetType.Radio);
    expect(unlabeled.props["selected"]).toBe(true);
  });

  test("uncontrolled mode stores selection under explicit group name", () => {
    const store = new StateStore();
    const calls: string[] = [];
    const group = RadioGroup({
      defaultValue: "a",
      name: "plan",
      onValueChange: (v) => {
        calls.push(`change:${v}`);
      },
      children: [
        Radio({
          value: "a",
          onClick: () => {
            calls.push("child:a");
          },
        }),
        Radio({ value: "b", disabled: true }),
      ],
    });

    const radioA = group.children![0]! as ReconcilableWidget;
    const radioB = group.children![1]! as ReconcilableWidget;

    expect(radioA.props["name"]).toBe("plan");
    expect(radioA.props["groupDefaultValue"]).toBe("a");
    expect(radioA.props["selected"]).toBeUndefined();

    radioA.onClick?.(makePayload({ stateStore: store }));
    expect(calls).toEqual(["child:a", "change:a"]);
    expect(store.stateForByName({ name: "plan", initial: "" })).toBe("a");

    radioB.onClick?.(makePayload({ stateStore: store }));
    expect(calls).toEqual(["child:a", "change:a"]);
  });

  test("derives group name from child radio values when name omitted", () => {
    const group = RadioGroup({
      children: [Radio({ value: "x" }), Radio({ value: "y" })],
    });

    expect(group.children?.[0]?.props["name"]).toBe("__radio::x|y");
  });
});
