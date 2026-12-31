import { describe, expect, test } from "bun:test";
import { runtime } from "./runtime.ts";

describe("runtime", () => {
  test("detects bun under bun test", () => {
    expect(runtime).toBe("bun");
  });
});
