import { describe, expect, it } from "bun:test";
import { OptionType } from "./enums.ts";

describe("OptionType", () => {
  it("defines string, boolean, and number option types", () => {
    expect(OptionType).toEqual({
      String: "string",
      Boolean: "boolean",
      Number: "number",
    });
  });
});
