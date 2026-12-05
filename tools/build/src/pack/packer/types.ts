import type { Platform } from "../enums.ts";
import type { MacOSMetadata, WindowsMetadata } from "../types.ts";

export interface PackBaseOptions {
  entryPoint: string;
  outputDir: string;
}

export type WindowsPackOptions = WindowsMetadata &
  PackBaseOptions & { platform: typeof Platform.Windows };

export type MacPackOptions = MacOSMetadata &
  PackBaseOptions & { platform: typeof Platform.MacOS };

export type PackOptions = WindowsPackOptions | MacPackOptions;
