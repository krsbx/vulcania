import { STATES_NONE } from "@vulcania/core";
import type { ViewStyle } from "@vulcania/layout";
import { describe, expect, test } from "bun:test";
import { resolveStyle } from "./style-resolve.ts";

describe("resolveStyle", () => {
  test("strips pseudo keys and returns base style when none declared", () => {
    const style: ViewStyle = { backgroundColor: "#111111", borderRadius: 4 };
    const resolved = resolveStyle(style, STATES_NONE);

    expect(resolved).toEqual({ backgroundColor: "#111111", borderRadius: 4 });
  });

  test("applies pseudo-state overrides in precedence order and caches by mask", () => {
    const style: ViewStyle = {
      backgroundColor: "#000000",
      borderColor: "#111111",
      _hover: { backgroundColor: "#222222", borderColor: "#222222" },
      _focus: { borderColor: "#333333" },
      _active: { backgroundColor: "#444444" },
      _checked: { borderWidth: 2 },
      _disabled: { opacity: 0.5 },
    };

    const hovered = resolveStyle(style, { ...STATES_NONE, hovered: true });
    expect(hovered.backgroundColor).toBe("#222222");
    expect(hovered.borderColor).toBe("#222222");

    expect(resolveStyle(style, { ...STATES_NONE, hovered: true })).toBe(
      hovered
    );

    const all = resolveStyle(style, {
      hovered: true,
      focused: true,
      pressed: true,
      checked: true,
      disabled: true,
    });
    expect(all.backgroundColor).toBe("#444444");
    expect(all.borderColor).toBe("#333333");
    expect(all.borderWidth).toBe(2);
    expect(all.opacity).toBe(0.5);
  });
});
