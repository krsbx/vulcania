import type { Architecture, Platform } from "../enums.ts";
import type {
  LinuxMetadata,
  MacOSMetadata,
  WindowsMetadata,
} from "../types.ts";

export interface PackBaseOptions {
  entryPoint: string;
  outputDir: string;
  /**
   * Directory containing the native libraries (SDL3 and its dependencies)
   * to ship with the app, e.g. `./ffi`.
   */
  libraryDir?: string;
  architecture?: Architecture | null;
}

export type WindowsPackOptions = WindowsMetadata &
  PackBaseOptions & { platform: typeof Platform.Windows };

export type MacPackOptions = MacOSMetadata &
  PackBaseOptions & { platform: typeof Platform.MacOS };

export type LinuxPackOptions = LinuxMetadata &
  PackBaseOptions & { platform: typeof Platform.Linux };

export type PackOptions =
  WindowsPackOptions | MacPackOptions | LinuxPackOptions;
