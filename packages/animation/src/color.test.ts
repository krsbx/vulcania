import { describe, expect, test } from "bun:test";
import { colorWithOpacity, formatPacked, parseColor } from "./color.ts";

describe("parseColor", () => {
  test("parses transparent as 0", () => {
    expect(parseColor("transparent")).toBe(0x00000000);
  });

  test("parses #rgb shorthand", () => {
    expect(parseColor("#f08")).toBe(parseColor("#ff0088ff"));
  });

  test("parses #rrggbb as opaque ABGR u32", () => {
    // r=0x11, g=0x22, b=0x33, a=0xff → 0xff332211
    expect(parseColor("#112233")).toBe(0xff332211);
  });

  test("parses #rrggbbaa with explicit alpha", () => {
    // r=0x10, g=0x20, b=0x30, a=0x40 → 0x40302010
    expect(parseColor("#10203040")).toBe(0x40302010);
  });

  test("returns magenta sentinel for non-hex or bad length", () => {
    expect(parseColor("rgb(0,0,0)")).toBe(0xff00ffff);
    expect(parseColor("#12")).toBe(0xff00ffff);
    expect(parseColor("#12345")).toBe(0xff00ffff);
    expect(parseColor("#1234567")).toBe(0xff00ffff);
    expect(parseColor("#123456789")).toBe(0xff00ffff);
  });
});

describe("colorWithOpacity", () => {
  test("scales alpha channel and preserves RGB", () => {
    const base = parseColor("#112233ff");
    const half = colorWithOpacity(base, 0.5);
    expect(half & 0x00ffffff).toBe(base & 0x00ffffff);
    expect((half >>> 24) & 255).toBe(128);
  });

  test("clamps opacity outside [0, 1]", () => {
    const base = parseColor("#112233cc");
    expect((colorWithOpacity(base, -0.5) >>> 24) & 255).toBe(0);
    expect((colorWithOpacity(base, 1.5) >>> 24) & 255).toBe(204);
  });
});

describe("formatPacked", () => {
  test("formats u32 to lowercase #rrggbbaa with zero padding", () => {
    expect(formatPacked(0x00000000)).toBe("#00000000");
    expect(formatPacked(0x04030201)).toBe("#01020304");
    expect(formatPacked(0xffffffff)).toBe("#ffffffff");
  });
});
