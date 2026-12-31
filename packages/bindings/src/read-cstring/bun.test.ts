import { ptr } from "bun:ffi";
import { describe, expect, test } from "bun:test";
import { readCString } from "./bun.ts";

describe("readCString (bun backend)", () => {
  test("reads NUL-terminated ASCII and UTF-8 strings from numeric pointers", () => {
    const asciiBuf = Buffer.from("hello world\0", "utf8");
    expect(readCString(ptr(asciiBuf))).toBe("hello world");

    const utf8Buf = Buffer.from("café ✓\0", "utf8");
    expect(readCString(ptr(utf8Buf))).toBe("café ✓");
  });

  test("reads strings from bigint pointers", () => {
    const buf = Buffer.from("bigint-test\0", "utf8");
    expect(readCString(BigInt(ptr(buf)))).toBe("bigint-test");
  });

  test("reads empty C string", () => {
    const buf = Buffer.from("\0", "utf8");
    expect(readCString(ptr(buf))).toBe("");
  });
});
