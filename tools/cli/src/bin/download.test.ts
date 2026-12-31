import { Architecture, Platform } from "@vulcania/build";
import * as devtools from "@vulcania/devtools";
import { describe, expect, it, spyOn } from "bun:test";
import { resolve } from "node:path";
import * as configMod from "../config/index.ts";
import type { VulcaniaConfig } from "../types.ts";
import { downloadCommand } from "./download.ts";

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
      [Platform.Linux]: { icon: "icon.png" },
    },
    architecture: {
      [Platform.Linux]: Architecture.X64,
    },
    ...overrides,
  };
}

describe("downloadCommand", () => {
  it("downloads directly without config when --out and --platform are provided", async () => {
    const copySpy = spyOn(devtools, "setupFfiCopy").mockResolvedValue({});
    try {
      await downloadCommand.run({
        out: "/tmp/ffi",
        platform: Platform.Linux,
        arch: Architecture.ARM64,
      });

      expect(copySpy).toHaveBeenCalledWith({
        dest: "/tmp/ffi",
        target: { architecture: Architecture.ARM64, platform: Platform.Linux },
      });
    } finally {
      copySpy.mockRestore();
    }
  });

  it("throws when no config is found and --out/--platform are incomplete", async () => {
    const loadSpy = spyOn(configMod, "loadConfig").mockResolvedValue(null);
    try {
      await expect(downloadCommand.run({})).rejects.toThrow(
        "No vulcania.config.* found."
      );
    } finally {
      loadSpy.mockRestore();
    }
  });

  it("downloads for configured platforms using config.library", async () => {
    const config = makeConfig();
    const loadSpy = spyOn(configMod, "loadConfig").mockResolvedValue({
      config,
      path: "/project/vulcania.config.ts",
    });
    const copySpy = spyOn(devtools, "setupFfiCopy").mockResolvedValue({});
    const logSpy = spyOn(console, "log").mockImplementation(() => {});

    try {
      await downloadCommand.run({});
      expect(copySpy).toHaveBeenCalledWith({
        dest: resolve("/project/libs", "linux-x64"),
        target: { architecture: Architecture.X64, platform: Platform.Linux },
        libraries: {},
      });
    } finally {
      loadSpy.mockRestore();
      copySpy.mockRestore();
      logSpy.mockRestore();
    }
  });

  it("lets --out, --platform, and --arch override config values", async () => {
    const config = makeConfig();
    const loadSpy = spyOn(configMod, "loadConfig").mockResolvedValue({
      config,
      path: "/project/vulcania.config.ts",
    });
    const copySpy = spyOn(devtools, "setupFfiCopy").mockResolvedValue({});
    const logSpy = spyOn(console, "log").mockImplementation(() => {});

    try {
      await downloadCommand.run({
        out: "custom-libs",
        platform: Platform.MacOS,
        arch: Architecture.ARM64,
        config: "/project/vulcania.config.ts",
      });

      expect(copySpy).toHaveBeenCalledWith({
        dest: resolve("custom-libs", "macos-arm64"),
        target: { architecture: Architecture.ARM64, platform: Platform.MacOS },
        libraries: {},
      });
    } finally {
      loadSpy.mockRestore();
      copySpy.mockRestore();
      logSpy.mockRestore();
    }
  });
});
