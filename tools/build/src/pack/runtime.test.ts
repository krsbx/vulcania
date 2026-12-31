import { describe, expect, it } from "bun:test";
import { execFileAsync, lazyload, runtime } from "./runtime.ts";

describe("runtime", () => {
  it("detects bun runtime during bun test", () => {
    expect(runtime).toBe("bun");
  });
});

describe("lazyload", () => {
  it("defers loading until first property access and caches the instance", () => {
    let calls = 0;
    const target = {
      value: 42,
      greet(name: string): string {
        return `hi ${name}`;
      },
    };

    const proxy = lazyload(() => {
      calls += 1;
      return target;
    });

    expect(calls).toBe(0);
    expect("value" in proxy).toBe(false);
    expect(calls).toBe(0);

    expect(proxy.value).toBe(42);
    expect(calls).toBe(1);
    expect("value" in proxy).toBe(true);
    expect("missing" in proxy).toBe(false);
    expect(proxy.greet("ts")).toBe("hi ts");
    expect(calls).toBe(1);
  });
});

describe("execFileAsync", () => {
  it("executes a command without a shell and returns stdout", async () => {
    const result = await execFileAsync(process.execPath, [
      "-e",
      "console.log('hello-runtime')",
    ]);

    expect(result.stdout.trim()).toBe("hello-runtime");
  });
});
