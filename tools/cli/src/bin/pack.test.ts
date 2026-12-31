import * as buildMod from "@vulcania/build";
import { Architecture, Platform } from "@vulcania/build";
import { describe, expect, it, spyOn } from "bun:test";
import { resolve } from "node:path";
import * as configMod from "../config/index.ts";
import type { VulcaniaConfig } from "../types.ts";
import { packCommand } from "./pack.ts";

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
    platform: {
      [Platform.Linux]: { icon: "icons/linux.png" },
    },
    architecture: {
      [Platform.Linux]: Architecture.X64,
    },
    ...overrides,
  };
}

describe("packCommand", () => {
  it("throws when no config is found", async () => {
    const loadSpy = spyOn(configMod, "loadConfig").mockResolvedValue(null);
    try {
      await expect(packCommand.run({})).rejects.toThrow(
        "Missing configs files!"
      );
    } finally {
      loadSpy.mockRestore();
    }
  });

  it("packs each configured platform sequentially with default output", async () => {
    const config = makeConfig();
    const loadSpy = spyOn(configMod, "loadConfig").mockResolvedValue({
      config,
      path: "/project/vulcania.config.ts",
    });
    const packSpy = spyOn(buildMod, "pack").mockResolvedValue(undefined);
    const logSpy = spyOn(console, "log").mockImplementation(() => {});

    try {
      await packCommand.run({});
      expect(packSpy).toHaveBeenCalledTimes(1);
      expect(packSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "app",
          platform: Platform.Linux,
          architecture: Architecture.X64,
          entryPoint: resolve("/project", "src/index.ts"),
          outputDir: resolve("/project", "dist"),
          libraryDir: resolve("/project", "libs", "linux-x64"),
          icon: resolve("/project", "icons/linux.png"),
        })
      );
    } finally {
      loadSpy.mockRestore();
      packSpy.mockRestore();
      logSpy.mockRestore();
    }
  });

  it("warns when --out overrides config.output and honors --entry", async () => {
    const config = makeConfig({ output: "build-out" });
    const loadSpy = spyOn(configMod, "loadConfig").mockResolvedValue({
      config,
      path: "/project/vulcania.config.ts",
    });
    const packSpy = spyOn(buildMod, "pack").mockResolvedValue(undefined);
    const warnSpy = spyOn(console, "warn").mockImplementation(() => {});
    const logSpy = spyOn(console, "log").mockImplementation(() => {});

    try {
      await packCommand.run({ entry: "custom.ts", out: "cli-out" });
      expect(warnSpy).toHaveBeenCalledTimes(1);
      expect(packSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          entryPoint: resolve("custom.ts"),
          outputDir: resolve("cli-out"),
        })
      );
    } finally {
      loadSpy.mockRestore();
      packSpy.mockRestore();
      warnSpy.mockRestore();
      logSpy.mockRestore();
    }
  });
});
