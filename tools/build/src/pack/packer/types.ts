import type { Architecture, Library, Platform } from "../enums.ts";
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
  /**
   * Libraries to ship from `libraryDir`. By default they're detected from
   * the bundle (SDL3 plus whichever of SDL3_image / SDL3_ttf / SDL3_mixer
   * the app calls); list them when that misses one, e.g. a library only
   * reached through computed access. SDL3 is always included.
   */
  libraries?: Library[];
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
