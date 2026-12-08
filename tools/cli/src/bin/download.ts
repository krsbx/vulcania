import { Architecture, Platform } from "@vulcania/build";
import { setupFfiCopy } from "@vulcania/devtools";
import { dirname, resolve } from "node:path";
import { loadConfig } from "../config/index.ts";
import {
  resolveConfigArchitecture,
  resolveConfigPlatforms,
} from "../config/resolver.ts";
import { formatTargetDirName } from "../resolver.ts";
import { assertConfigLibrary } from "./asserts.ts";
import { configOption, defineCommand } from "./command/index.ts";

export const downloadCommand = defineCommand({
  name: "download",
  summary:
    "Download the pre-built SDL libraries for each platform in the config, or for --platform",
  options: {
    out: {
      short: "o",
      argument: "PATH",
      description:
        "Folder to download into. With a config, replaces config.library (one <platform>-<arch> folder per platform)",
    },
    platform: {
      short: "p",
      choices: [Platform.Windows, Platform.Linux, Platform.MacOS],
      description: "Platform to download for. With a config, only this one",
    },
    arch: {
      short: "a",
      choices: [Architecture.ARM64, Architecture.X64],
      description:
        "Architecture to download for (default: the config's, or this machine's)",
    },
    config: configOption,
  },
  async run({
    out: outFlag,
    platform: platformFlag,
    arch: archFlag,
    config: configFlag,
  }): Promise<void> {
    // Everything given on the command line: no config needed
    if (outFlag && platformFlag && !configFlag) {
      await setupFfiCopy({
        dest: outFlag,
        target: { architecture: archFlag, platform: platformFlag },
      });

      return;
    }

    const loaded = await loadConfig({ configFile: configFlag });

    if (!loaded) {
      throw new Error(
        `[Vulcania CLI] No vulcania.config.* found. Pass --out and --platform, or --config PATH`
      );
    }

    const { config, path: configPath } = loaded;

    console.log(`[Vulcania CLI] Downloading FFI using ${configPath}`);

    // Flags take precedence over the config
    let libraryRoot: string;

    if (outFlag) {
      libraryRoot = resolve(outFlag);
    } else {
      assertConfigLibrary(config);
      libraryRoot = resolve(dirname(configPath), config.library);
    }

    const platforms = platformFlag
      ? [platformFlag]
      : resolveConfigPlatforms(config, true);

    await Promise.all(
      platforms.map((targetPlatform) => {
        const targetArch =
          archFlag ?? resolveConfigArchitecture(targetPlatform, config);

        return setupFfiCopy({
          dest: resolve(
            libraryRoot,
            formatTargetDirName(targetPlatform, targetArch)
          ),
          target: { architecture: targetArch, platform: targetPlatform },
          libraries: config.libraries ?? {},
        });
      })
    );
  },
});
