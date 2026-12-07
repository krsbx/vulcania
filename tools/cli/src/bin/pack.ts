import {
  CommandLineAction,
  CommandLineStringParameter,
} from "@rushstack/ts-command-line";
import { pack } from "@vulcania/build";
import type { AppMetadata } from "@vulcania/build/pack";
import { dirname, resolve } from "node:path";
import { loadConfig } from "../config/index.ts";
import {
  resolveConfigArchitecture,
  resolveConfigPlatforms,
} from "../config/resolver.ts";
import { assertRequiredConfig } from "./asserts.ts";
import { resolveFolderName } from "./resolver.ts";

export class PackVulcaniaAction extends CommandLineAction {
  private _out: CommandLineStringParameter;
  private _config: CommandLineStringParameter;

  public constructor() {
    super({
      actionName: "pack",
      summary: "Build Vulcania package to be shipped",
      documentation: "Run with `vulcania pack` ",
    });

    this._out = this.defineStringParameter({
      parameterLongName: "--out",
      parameterShortName: "-o",
      argumentName: "PATH",
      description:
        "Directory to write the packages to (default: config.output, or dist next to the config)",
      required: false,
    });

    this._config = this.defineStringParameter({
      parameterLongName: "--config",
      parameterShortName: "-c",
      argumentName: "PATH",
      description:
        "Path to a vulcania config file (default: the nearest vulcania.config.*, searching up to the package root)",
      required: false,
    });
  }

  protected override async onExecuteAsync(): Promise<void> {
    const output = this._out.value;
    const configFile = this._config.value;

    const loaded = await loadConfig({ configFile });

    if (!loaded) {
      throw new Error(`[Vulcania CLI] Missing configs files!`);
    }

    const { config, path } = loaded;

    assertRequiredConfig(config);

    const platforms = resolveConfigPlatforms(config, true);

    // Paths in the config (entry, output, library, icons) are relative to the
    // config file, not to wherever the command runs: the finder may have
    // walked up to the package root. `--out` is a CLI flag, so it stays
    // relative to the working directory.
    const configDir = dirname(path);
    const entryPoint = resolve(configDir, config.entry);

    if (output && config.output) {
      console.warn(
        `[Vulcania CLI] --out given, ignoring config.output (${config.output})`
      );
    }

    const outputDir = output
      ? resolve(output)
      : resolve(configDir, config.output ?? "dist");

    console.log(`[Vulcania CLI] Packing ${path} into ${outputDir}`);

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
        resolveFolderName(platform, architecture)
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
  }
}
