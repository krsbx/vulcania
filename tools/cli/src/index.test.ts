import { describe, expect, it } from "bun:test";
import { defineConfig } from "./index.ts";

describe("defineConfig", () => {
  it("returns the config object unchanged", () => {
    const config = {
      name: "demo",
      displayName: "Demo",
      author: "Vulcania",
      description: "Demo app",
      version: "1.0.0" as const,
      bundleId: "dev.vulcania.demo",
      entry: "src/index.ts",
      library: "libs",
      platform: {},
    };

    expect(defineConfig(config)).toBe(config);
  });

  it("returns a config factory function unchanged", () => {
    const factory = (): {
      name: string;
      displayName: string;
      author: string;
      description: string;
      version: `${number}.${number}.${number}`;
      bundleId: string;
      entry: string;
      library: string;
      platform: Record<string, never>;
    } => ({
      name: "demo",
      displayName: "Demo",
      author: "Vulcania",
      description: "Demo app",
      version: "1.0.0" as const,
      bundleId: "dev.vulcania.demo",
      entry: "src/index.ts",
      library: "libs",
      platform: {},
    });

    expect(defineConfig(factory)).toBe(factory);
  });
});
