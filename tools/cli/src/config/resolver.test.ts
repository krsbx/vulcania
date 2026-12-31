import { Architecture, getHostArchitecture, Platform } from "@vulcania/build";
import { describe, expect, it } from "bun:test";
import type { VulcaniaConfig } from "../types.ts";
import {
  resolveConfigArchitecture,
  resolveConfigPlatforms,
} from "./resolver.ts";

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

describe("resolveConfigPlatforms", () => {
  it("returns all configured platforms", () => {
    const config = makeConfig({
      platform: {
        [Platform.MacOS]: { icon: "icon.icns" },
        [Platform.Linux]: { icon: "icon.png" },
      },
    });

    expect(resolveConfigPlatforms(config, true)).toEqual([
      Platform.Linux,
      Platform.MacOS,
    ]);
  });

  it("returns empty array when throwOnEmpty is false", () => {
    expect(resolveConfigPlatforms(makeConfig(), false)).toEqual([]);
  });

  it("throws when no platforms are configured and throwOnEmpty is true", () => {
    expect(() => resolveConfigPlatforms(makeConfig(), true)).toThrow(
      "Missing platform on config!"
    );
  });
});

describe("resolveConfigArchitecture", () => {
  it("returns configured architecture for the platform", () => {
    const config = makeConfig({
      architecture: { [Platform.Linux]: Architecture.ARM64 },
    });

    expect(resolveConfigArchitecture(Platform.Linux, config)).toBe(
      Architecture.ARM64
    );
  });

  it("falls back to host architecture when omitted", () => {
    expect(resolveConfigArchitecture(Platform.MacOS, makeConfig())).toBe(
      getHostArchitecture()
    );
  });
});
