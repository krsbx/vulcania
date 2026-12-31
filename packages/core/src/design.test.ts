import { describe, expect, test } from "bun:test";
import {
  disabledStyle,
  focusableWhen,
  focusStyle,
  MeterZone,
  Metrics,
  Palette,
} from "./design.ts";

describe("design tokens", () => {
  test("MeterZone values index Palette", () => {
    expect(Palette[MeterZone.Success]).toBe(Palette.success);
    expect(Palette[MeterZone.Warning]).toBe(Palette.warning);
    expect(Palette[MeterZone.Error]).toBe(Palette.error);
  });

  test("Metrics contains expected positive numeric values", () => {
    for (const value of Object.values(Metrics)) {
      expect(typeof value).toBe("number");
      expect(value).toBeGreaterThan(0);
    }
  });
});

describe("disabledStyle", () => {
  test("defaults opacity to 0.5", () => {
    expect(disabledStyle(undefined)).toEqual({ opacity: 0.5 });
    expect(disabledStyle({})).toEqual({ opacity: 0.5 });
  });

  test("user _disabled override wins", () => {
    const style = { _disabled: { opacity: 0.25, color: "#000000" } };
    expect(disabledStyle(style)).toEqual({ opacity: 0.25, color: "#000000" });
  });
});

describe("focusStyle", () => {
  test("applies focus border color by default", () => {
    expect(focusStyle(undefined)).toEqual({
      borderColor: Palette.borderFocus,
    });
  });

  test("layers extra after default and user _focus last", () => {
    const style = {
      _focus: { borderColor: "#ff0000" },
    };
    const result = focusStyle(style, {
      backgroundColor: "#111111",
    } as Record<string, unknown>);
    expect(result as Record<string, unknown>).toEqual({
      borderColor: "#ff0000",
      backgroundColor: "#111111",
    });
  });
});

describe("focusableWhen", () => {
  test("returns true unless explicitly false", () => {
    expect(focusableWhen(true)).toBe(true);
    expect(focusableWhen(undefined)).toBe(true);
    expect(focusableWhen(false)).toBe(false);
  });
});
