import { describe, expect, test } from "bun:test";
import { lazyload, Runtime, runtime } from "./runtime.ts";

describe("runtime", () => {
  test("detects bun under bun test", () => {
    expect(runtime).toBe(Runtime.Bun);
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
