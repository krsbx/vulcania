import {
  getHostPlatform,
  Library,
  resolveLibraryFileName,
} from "@vulcania/build";
import { afterEach, describe, expect, it } from "bun:test";
import { resolve } from "node:path";
import { LIBRARY_ENV } from "../../../shared/constants.ts";
import { resolveConfigArchitecture } from "../config/resolver.ts";
import { formatTargetDirName } from "../resolver.ts";
import type { VulcaniaConfig } from "../types.ts";
import { injectVulcania } from "./inject.ts";

const savedEnv: Record<string, string | undefined> = {};

afterEach(() => {
  for (const [key, value] of Object.entries(savedEnv)) {
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
});

describe("injectVulcania", () => {
  it("sets LIBRARY_ENV variables for every Library resolved against configPath", () => {
    for (const key of Object.values(LIBRARY_ENV)) {
      savedEnv[key] = process.env[key];
    }

    const configPath = "/tmp/project/vulcania.config.ts";
    const config: VulcaniaConfig = {
      name: "demo",
      displayName: "Demo",
      author: "Vulcania",
      description: "Demo",
      version: "1.0.0",
      bundleId: "dev.vulcania.demo",
      entry: "src/index.ts",
      library: "libs",
      platform: {},
    };

    injectVulcania(configPath, config);

    const platform = getHostPlatform();
    const arch = resolveConfigArchitecture(platform, config);
    const dirName = formatTargetDirName(platform, arch);

    for (const library of Object.values(Library)) {
      expect(process.env[LIBRARY_ENV[library]]).toBe(
        resolve(
          "/tmp/project/libs",
          dirName,
          resolveLibraryFileName(library, platform)
        )
      );
    }
  });
});
