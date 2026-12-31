import { WidgetType, type WidgetDescriptor } from "@vulcania/layout";
import { describe, expect, test } from "bun:test";
import { propsOf } from "./props.ts";

describe("propsOf", () => {
  test("returns the descriptor props object by reference", () => {
    const props = { text: "hello", count: 3 };
    const descriptor: WidgetDescriptor = {
      type: WidgetType.Label,
      props,
      children: [],
    };
    const typed = propsOf<{ text: string; count: number }>(descriptor);
    expect(typed).toBe(props);
    expect(typed.text).toBe("hello");
    expect(typed.count).toBe(3);
  });
});
