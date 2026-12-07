import { Architecture, Platform } from "@vulcania/build";
import { setupFfiCopy } from "@vulcania/devtools";
import { dirname, resolve } from "node:path";
import { loadConfig } from "../config/index.ts";
import {
  resolveConfigArchitecture,
  resolveConfigPlatforms,
} from "../config/resolver.ts";
import { assertConfigLibrary } from "./asserts.ts";
import { configOption, defineCommand } from "./command/index.ts";
import { resolveFolderName } from "./resolver.ts";

export const downloadCommand = defineCommand({
  name: "download",
  summary: "Download Vulcania pre-built FFI library",
  options: {
    out: {
      short: "o",
      argument: "PATH",
      description:
        "Directory to store the pre-built FFI. With a config, replaces config.library (one PLATFORM-ARCH folder per platform)",
    },
    platform: {
      short: "p",
      choices: [Platform.Windows, Platform.Linux, Platform.MacOS],
      description:
        "Platform to download for. With a config, downloads only this platform",
    },
    architecture: {
      short: "a",
      choices: [Architecture.ARM64, Architecture.X64],
      description:
        "Architecture to download for. Defaults to the config's, or the host's",
    },
    config: configOption,
  },
  async run({
    out: output,
    platform,
    architecture,
    config: configFile,
  }): Promise<void> {
    // Everything given on the command line: no config needed
    if (output && platform && !configFile) {
      await setupFfiCopy({
        dest: output,
        target: { architecture, platform },
      });

      return;
    }

    const loaded = await loadConfig({ configFile });

    if (!loaded) {
      throw new Error(
        `[Vulcania CLI] No vulcania.config.* found. Pass --out and --platform, or --config PATH`
      );
    }

    const { config, path } = loaded;

    console.log(`[Vulcania CLI] Downloading FFI using ${path}`);

    // Flags take precedence over the config
    let root: string;

    if (output) {
      root = resolve(output);
    } else {
      assertConfigLibrary(config);
      root = resolve(dirname(path), config.library);
    }

    const platforms = platform
      ? [platform]
      : resolveConfigPlatforms(config, true);

    await Promise.all(
      platforms.map((target) => {
        const arch = architecture ?? resolveConfigArchitecture(target, config);

        return setupFfiCopy({
          dest: resolve(root, resolveFolderName(target, arch)),
          target: { architecture: arch, platform: target },
        });
      })
    );
  },
});
