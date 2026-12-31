import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { lazyload, resolveDylib } from "./ffi.ts";

const TEST_ENV = "VULCANIA_TEST_DYLIB_OVERRIDE";

afterEach(() => {
  delete process.env[TEST_ENV];
});

describe("resolveDylib", () => {
  test("prefers explicit environment variable override", () => {
    process.env[TEST_ENV] = "/custom/path/libfoo.dylib";
    const resolved = resolveDylib("Foo", TEST_ENV, ["libfoo.so"]);
    expect(resolved).toBe("/custom/path/libfoo.dylib");
  });

  test("returns first existing absolute candidate", () => {
    const dir = mkdtempSync(join(tmpdir(), "vulcania-ffi-test-"));
    try {
      const existing = join(dir, "libfoo.dylib");
      writeFileSync(existing, "");

      const resolved = resolveDylib("Foo", TEST_ENV, [
        join(dir, "missing.dylib"),
        existing,
      ]);
      expect(resolved).toBe(existing);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("passes bare soname through to system loader search path", () => {
    expect(resolveDylib("Foo", TEST_ENV, ["libfoo.so.0"])).toBe("libfoo.so.0");
  });

  test("throws helpful error when no candidate matches", () => {
    expect(() =>
      resolveDylib("Foo", TEST_ENV, ["/definitely/missing/libfoo.dylib"])
    ).toThrow(/Foo shared library not found.*VULCANIA_TEST_DYLIB_OVERRIDE/);
  });
});

describe("lazyload", () => {
  test("defers factory execution until first property access and caches result", () => {
    let calls = 0;
    const proxy = lazyload(() => {
      calls++;
      return { value: 42, greet: (): string => "hi" };
    });

    expect(calls).toBe(0);
    expect("value" in proxy).toBe(false);

    expect(proxy.value).toBe(42);
    expect(calls).toBe(1);
    expect("value" in proxy).toBe(true);
    expect("missing" in proxy).toBe(false);

    expect(proxy.greet()).toBe("hi");
    expect(calls).toBe(1);
  });
});
