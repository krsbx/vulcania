import { describe, expect, test } from "bun:test";
import { SizeUnit } from "./enums.ts";
import { SizeUnitValues } from "./style.ts";

describe("style constants", () => {
  test("SizeUnitValues mirrors SizeUnit", () => {
    expect(SizeUnitValues).toBe(SizeUnit);
  });
});
