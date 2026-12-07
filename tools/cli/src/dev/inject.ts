import {
  getHostPlatform,
  Library,
  resolveLibraryFileName,
} from "@vulcania/build";
import { dirname, resolve } from "node:path";
import { LIBRARY_ENV } from "../../../shared/constants.ts";
import { resolveConfigArchitecture } from "../config/resolver.ts";
import { formatTargetDirName } from "../resolver.ts";
import type { VulcaniaConfig } from "../types.ts";

export function injectVulcania(
  configPath: string,
  config: VulcaniaConfig
): void {
  const platform = getHostPlatform();
  const libraryRoot = resolve(dirname(configPath), config.library);
  const arch = resolveConfigArchitecture(platform, config);

  for (const library of Object.values(Library)) {
    process.env[LIBRARY_ENV[library]] = resolve(
      libraryRoot,
      formatTargetDirName(platform, arch),
      resolveLibraryFileName(library, platform)
    );
  }
}
