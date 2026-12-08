import { pack } from "@vulcania/build";
import type { AppMetadata } from "@vulcania/build/pack";
import { dirname, resolve } from "node:path";
import { loadConfig } from "../config/index.ts";
import {
  resolveConfigArchitecture,
  resolveConfigPlatforms,
} from "../config/resolver.ts";
import { formatTargetDirName } from "../resolver.ts";
import { assertRequiredConfig } from "./asserts.ts";
import { configOption, defineCommand } from "./command/index.ts";

export const packCommand = defineCommand({
  name: "pack",
  summary:
    "Pack the app into a distributable package for each platform in the config",
  options: {
    entry: {
      short: "e",
      argument: "PATH",
      description:
        "App entry to pack, relative to the current folder (default: config.entry)",
    },
    out: {
      short: "o",
      argument: "PATH",
      description:
        "Folder to write the packages to (default: config.output, or dist next to the config)",
    },
    config: configOption,
  },
  async run({
    entry: entryFlag,
    out: outFlag,
    config: configFlag,
  }): Promise<void> {
    const loaded = await loadConfig({ configFile: configFlag });

    if (!loaded) {
      throw new Error(`[Vulcania CLI] Missing configs files!`);
    }

    const { config, path: configPath } = loaded;

    assertRequiredConfig(config);

    const platforms = resolveConfigPlatforms(config, true);

    // Paths in the config (entry, output, library, icons) are relative to the
    // config file, not to wherever the command runs: the finder may have
    // walked up to the package root. `--out` is a CLI flag, so it stays
    // relative to the working directory.
    const configDir = dirname(configPath);
    const entryPoint = entryFlag
      ? resolve(entryFlag)
      : resolve(configDir, config.entry);

    if (outFlag && config.output) {
      console.warn(
        `[Vulcania CLI] --out given, ignoring config.output (${config.output})`
      );
    }

    const outputDir = outFlag
      ? resolve(outFlag)
      : resolve(configDir, config.output ?? "dist");

    console.log(`[Vulcania CLI] Packing ${configPath} into ${outputDir}`);

    const appMetadata: AppMetadata = {
      name: config.name,
      displayName: config.displayName,
      author: config.author,
      description: config.description,
      version: config.version,
      bundleId: config.bundleId,
    };

    // One at a time: every pack() writes <outputDir>/bundle.js and the SEA
    // binary <outputDir>/<name> before moving it, so parallel runs would
    // delete or overwrite each other's files.
    for (const platform of platforms) {
      const architecture = resolveConfigArchitecture(platform, config);
      const libraryDir = resolve(
        configDir,
        config.library,
        formatTargetDirName(platform, architecture)
      );

      // Non-null: resolveConfigPlatforms only returns configured platforms
      const platformMetadata = config.platform[platform]!;

      await pack({
        ...appMetadata,
        ...platformMetadata,
        icon: resolve(configDir, platformMetadata.icon),
        platform,
        architecture,
        entryPoint,
        outputDir,
        libraryDir,
      });
    }
  },
});
