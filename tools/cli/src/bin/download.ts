import {
  CommandLineAction,
  CommandLineChoiceParameter,
  CommandLineStringParameter,
} from "@rushstack/ts-command-line";
import { Architecture, Platform, resolvePlatform } from "@vulcania/build";
import { setupFfiCopy } from "@vulcania/devtools";
import path from "node:path";
import { loadConfig } from "../config/index.ts";
import { resolveConfigPlatforms } from "../config/resolver.ts";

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
      description: "Path to store the pre-built FFI",
      required: false,
    });

    this._platform = this.defineChoiceParameter({
      parameterLongName: "--platform",
      parameterShortName: "-p",
      alternatives: [Platform.Windows, Platform.Linux, Platform.MacOS],
      description: "",
      required: false,
    });

    this._architecture = this.defineChoiceParameter({
      parameterLongName: "--architecture",
      parameterShortName: "-a",
      description: "",
      alternatives: [Architecture.ARM64, Architecture.X64],
      required: false,
    });

    this._config = this.defineStringParameter({
      parameterLongName: "--config",
      parameterShortName: "-c",
      argumentName: "PATH",
      description:
        "Path to a vulcania config file (default: vulcania.config.{ts,js} in the current directory)",
      required: false,
    });
  }

  protected override async onExecuteAsync(): Promise<void> {
    const output = this._out.value;
    const platform = this._platform.value;
    const architecture = this._architecture.value;
    const configFile = this._config.value;

    if (!output || !platform || configFile) {
      console.log(`[Vulcania CLI] Downloading FFI using vulcania config files`);

      const loaded = await loadConfig({ configFile });

      if (!loaded) {
        throw new Error(`[Vulcania CLI] Missing configs files!`);
      }

      const config = loaded.config;

      const platforms = resolveConfigPlatforms(config);

      if (!platforms.length) {
        console.warn(
          `[Vulcania CLI] Missing platform, downloading FFI based on host platform instead!`
        );

        platforms.push(resolvePlatform());
      }

      if (!config.library) {
        throw new Error(`[Vulcania CLI] Missing library dump locations`);
      }

      if (typeof config.library !== "string") {
        throw new Error(`[Vulcania CLI] config.library is not strings!`);
      }

      await Promise.all(
        platforms.map((platform) => {
          const arch =
            platform === Platform.MacOS
              ? (config.architecture?.macos ?? undefined)
              : undefined;
          const foldername = `${platform}${arch ? `-${arch}` : ""}`;

          const dest = path.resolve(
            path.dirname(loaded.path),
            config.library,
            foldername
          );

          return setupFfiCopy({
            dest: dest,
            target: {
              architecture: arch,
              platform: platform,
            },
          });
        })
      );

      return;
    }

    await setupFfiCopy({
      dest: output,
      target: {
        architecture: architecture,
        platform: platform,
      },
    });
  }
}
