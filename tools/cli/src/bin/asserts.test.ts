import { describe, expect, it } from "bun:test";
import type { VulcaniaConfig } from "../types.ts";
import {
  assertConfigEntry,
  assertConfigLibrary,
  assertRequiredConfig,
} from "./asserts.ts";

function makeConfig(overrides: Partial<VulcaniaConfig> = {}): VulcaniaConfig {
  return {
    name: "app",
    displayName: "App",
    author: "Author",
    description: "Desc",
    version: "1.0.0",
    bundleId: "dev.vulcania.app",
    entry: "src/index.ts",
    library: "libs",
    platform: {},
    ...overrides,
  };
}

describe("config assertions", () => {
  it("assertConfigLibrary passes for non-empty string and throws otherwise", () => {
    expect(() => assertConfigLibrary(makeConfig())).not.toThrow();
    expect(() =>
      assertConfigLibrary(makeConfig({ library: 123 as unknown as string }))
    ).toThrow("config.library must be a string");
    expect(() => assertConfigLibrary(makeConfig({ library: "" }))).toThrow(
      "config.library must not be empty"
    );
  });

  it("assertConfigEntry passes for non-empty string and throws otherwise", () => {
    expect(() => assertConfigEntry(makeConfig())).not.toThrow();
    expect(() =>
      assertConfigEntry(makeConfig({ entry: undefined as unknown as string }))
    ).toThrow("config.entry must be a string");
    expect(() => assertConfigEntry(makeConfig({ entry: "" }))).toThrow(
      "config.entry must not be empty"
    );
  });

  it("assertRequiredConfig checks both library and entry", () => {
    expect(() => assertRequiredConfig(makeConfig())).not.toThrow();
    expect(() => assertRequiredConfig(makeConfig({ library: "" }))).toThrow(
      "config.library must not be empty"
    );
    expect(() => assertRequiredConfig(makeConfig({ entry: "" }))).toThrow(
      "config.entry must not be empty"
    );
  });
});
