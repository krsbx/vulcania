import {
  CommandLineAction,
  CommandLineChoiceParameter,
  CommandLineStringParameter,
} from "@rushstack/ts-command-line";
import { Architecture, Platform } from "@vulcania/build";
import { setupFfiCopy } from "@vulcania/devtools";
import { dirname, resolve } from "node:path";
import { loadConfig } from "../config/index.ts";
import {
  resolveConfigArchitecture,
  resolveConfigPlatforms,
} from "../config/resolver.ts";
import { assertConfigLibrary } from "./asserts.ts";
import { resolveFolderName } from "./resolver.ts";

export class DownloadVulcaniaAction extends CommandLineAction {
  private _out: CommandLineStringParameter;
  private _platform: CommandLineChoiceParameter<Platform>;
  private _architecture: CommandLineChoiceParameter<Architecture>;
  private _config: CommandLineStringParameter;

  public constructor() {
    super({
      actionName: "download",
      summary: "Download Vulcania pre-built FFI library",
      documentation:
        "Run with `vulcania download --out PATH --platform PLATFORM --architecture ARCHITECTURE` ",
    });

    this._out = this.defineStringParameter({
      parameterLongName: "--out",
      parameterShortName: "-o",
      argumentName: "PATH",
      description:
        "Directory to store the pre-built FFI. With a config, replaces config.library (one PLATFORM-ARCH folder per platform)",
      required: false,
    });

    this._platform = this.defineChoiceParameter({
      parameterLongName: "--platform",
      parameterShortName: "-p",
      alternatives: [Platform.Windows, Platform.Linux, Platform.MacOS],
      description:
        "Platform to download for. With a config, downloads only this platform",
      required: false,
    });

    this._architecture = this.defineChoiceParameter({
      parameterLongName: "--architecture",
      parameterShortName: "-a",
      description:
        "Architecture to download for. Defaults to the config's, or the host's",
      alternatives: [Architecture.ARM64, Architecture.X64],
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
    const platform = this._platform.value;
    const architecture = this._architecture.value;
    const configFile = this._config.value;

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
  }
}
