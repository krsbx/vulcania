import { describe, expect, test } from "bun:test";
import { rgba } from "./color.ts";

describe("rgba", () => {
  test("packs RGBA channels little-endian with default opaque alpha", () => {
    expect(rgba({ r: 0x11, g: 0x22, b: 0x33 })).toBe(0xff332211);
  });

  test("respects explicit alpha including 0 and 255", () => {
    expect(rgba({ r: 255, g: 0, b: 0, a: 255 })).toBe(0xff0000ff);
    expect(rgba({ r: 0, g: 255, b: 0, a: 128 })).toBe(0x8000ff00);
    expect(rgba({ r: 0, g: 0, b: 255, a: 0 })).toBe(0x00ff0000);
  });

  test("masks channels to 8 bits and returns unsigned 32-bit integer", () => {
    const packed = rgba({ r: 0x1ff, g: -1, b: 0x200, a: 0x180 });
    expect(packed).toBe(0x8000ffff);
    expect(packed).toBeGreaterThanOrEqual(0);
  });
});
