import { Palette } from "@vulcania/core";
import { describe, expect, test } from "bun:test";
import {
  resolveFillColor,
  resolveFillColorClamped,
} from "./color-stops.ts";

describe("color-stops", () => {
  const stops = [
    { at: 0.7, color: "#ff0000" },
    { at: 0, color: "#00ff00" },
    { at: 0.4, color: "#ffff00" },
  ];

  test("picks highest stop with at <= ratio (unsorted input)", () => {
    expect(resolveFillColor({ ratio: 0, colorStops: stops })).toBe("#00ff00");
    expect(resolveFillColor({ ratio: 0.5, colorStops: stops })).toBe("#ffff00");
    expect(resolveFillColor({ ratio: 0.9, colorStops: stops })).toBe("#ff0000");
  });

  test("falls back to fillStyle.backgroundColor then Palette.accent", () => {
    expect(
      resolveFillColor({ ratio: 0.5, fillStyle: { backgroundColor: "#123456" } })
    ).toBe("#123456");
    expect(resolveFillColor({ ratio: 0.5 })).toBe(Palette.accent);
  });

  test("resolveFillColorClamped clamps out-of-range ratios", () => {
    expect(resolveFillColorClamped({ ratio: -1, colorStops: stops })).toBe(
      "#00ff00"
    );
    expect(resolveFillColorClamped({ ratio: 2, colorStops: stops })).toBe(
      "#ff0000"
    );
  });
});
