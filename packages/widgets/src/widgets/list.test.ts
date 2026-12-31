import { describe, expect, test } from "bun:test";
import {
  FlexDirection,
  ListOrientation,
  Overflow,
  WidgetType,
} from "@vulcania/layout";
import { Label } from "./label.ts";
import { List } from "./list.ts";

describe("List", () => {
  test("defaults to vertical scrolling container with full dimensions", () => {
    const renderItem = (index: number): ReturnType<typeof Label> =>
      Label({ text: `Row ${index}` });
    const onClick = (): void => {};
    const list = List({
      itemCount: 100,
      itemSize: 32,
      overscan: 5,
      renderItem,
      key: "items",
      onClick,
    });

    expect(list.type).toBe(WidgetType.List);
    expect(list.key).toBe("items");
    expect(list.props["itemCount"]).toBe(100);
    expect(list.props["itemSize"]).toBe(32);
    expect(list.props["overscan"]).toBe(5);
    expect(list.props["orientation"]).toBe(ListOrientation.Vertical);
    expect(list.props["renderItem"]).toBe(renderItem);
    expect(list.style).toEqual({
      overflow: Overflow.Scroll,
      width: "100%",
      height: "100%",
      flexDirection: FlexDirection.Column,
    });
    expect(list.onClick).toBe(onClick);
  });

  test("uses row flexDirection for horizontal orientation and lets style override", () => {
    const list = List({
      itemCount: 10,
      itemSize: 64,
      orientation: ListOrientation.Horizontal,
      renderItem: (i) => Label({ text: String(i) }),
      style: { width: 300, height: 80 },
    });

    expect(list.props["orientation"]).toBe(ListOrientation.Horizontal);
    expect(list.style?.flexDirection).toBe(FlexDirection.Row);
    expect(list.style?.width).toBe(300);
    expect(list.style?.height).toBe(80);
  });
});
