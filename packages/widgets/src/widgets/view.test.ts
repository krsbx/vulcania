import { WidgetType } from "@vulcania/layout";
import { describe, expect, test } from "bun:test";
import { Label } from "./label.ts";
import { View } from "./view.ts";

describe("View", () => {
  test("creates a View descriptor with style, children, key, and handlers", () => {
    const onClick = (): void => {};
    const child = Label({ text: "inside" });
    const view = View({
      key: "box",
      style: { width: 120, height: 80 },
      children: [child],
      onClick,
    });

    expect(view.type).toBe(WidgetType.View);
    expect(view.props).toEqual({});
    expect(view.key).toBe("box");
    expect(view.style).toEqual({ width: 120, height: 80 });
    expect(view.children).toEqual([child]);
    expect(view.onClick).toBe(onClick);
  });
});
