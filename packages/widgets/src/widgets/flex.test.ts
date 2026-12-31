import { describe, expect, test } from "bun:test";
import {
  FlexAlign,
  FlexDirection,
  FlexJustify,
  WidgetType,
} from "@vulcania/layout";
import { Flex } from "./flex.ts";
import { Label } from "./label.ts";

describe("Flex", () => {
  test("lowers flex shorthand props into style and preserves children and key", () => {
    const child = Label({ text: "item" });
    const onClick = (): void => {};
    const flex = Flex({
      direction: FlexDirection.Row,
      gap: 12,
      justifyContent: FlexJustify.SpaceBetween,
      alignItems: FlexAlign.Center,
      key: "row",
      children: [child],
      onClick,
    });

    expect(flex.type).toBe(WidgetType.Flex);
    expect(flex.key).toBe("row");
    expect(flex.children).toEqual([child]);
    expect(flex.onClick).toBe(onClick);
    expect(flex.style).toEqual({
      flexDirection: FlexDirection.Row,
      gap: 12,
      justifyContent: FlexJustify.SpaceBetween,
      alignItems: FlexAlign.Center,
    });
  });

  test("lets explicit style override shorthand props", () => {
    const flex = Flex({
      direction: FlexDirection.Row,
      gap: 4,
      style: {
        flexDirection: FlexDirection.Column,
        gap: 20,
        padding: 8,
      },
    });

    expect(flex.style?.flexDirection).toBe(FlexDirection.Column);
    expect(flex.style?.gap).toBe(20);
    expect(flex.style?.padding).toBe(8);
  });
});
