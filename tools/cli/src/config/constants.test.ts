import { describe, expect, it } from "bun:test";
import { CONFIG_FILES } from "./constants.ts";

describe("CONFIG_FILES", () => {
  it("lists config filenames in priority order", () => {
    expect(CONFIG_FILES).toEqual([
      "vulcania.config.ts",
      "vulcania.config.mts",
      "vulcania.config.cts",
      "vulcania.config.js",
      "vulcania.config.mjs",
      "vulcania.config.cjs",
    ]);
  });
});
