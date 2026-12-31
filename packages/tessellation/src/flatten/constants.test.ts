import { describe, expect, test } from "bun:test";
import { DEFAULT_TOLERANCE, MAX_RECURSION_DEPTH } from "./constants.ts";

describe("flatten/constants", () => {
  test("exports positive tolerance and recursion depth limits", () => {
    expect(DEFAULT_TOLERANCE).toBeGreaterThan(0);
    expect(MAX_RECURSION_DEPTH).toBeGreaterThan(0);
  });
});
