import {
  CommandLineAction,
  CommandLineChoiceParameter,
  CommandLineStringParameter,
} from "@rushstack/ts-command-line";
import { Architecture, Platform } from "@vulcania/build";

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
    const useConfig = !output && !platform && !architecture;
  }
}
