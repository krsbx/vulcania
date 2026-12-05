import type { Architecture, Platform } from "./enums.ts";

export interface AppMetadata {
  /**
   * Machine readable app slug (used for filenames and directory names)
   * @example "vulcania"
   */
  name: string;
  /**
   * Human readable app name
   * @example "Vulcania"
   */
  displayName: string;
  /**
   * Author or creator of the app
   * @example "KRSBX"
   */
  author: string | null;
  /**
   * Description of the app
   * @example "Vulcania is a framework for building apps"
   */
  description: string | null;
  /**
   * Version of the app
   * @example "1.0.0"
   */
  version: `${number}.${number}.${number}`;
  /**
   * Required for MacOS / Linux
   * @example "com.krsbx.vulcania"
   */
  bundleId: string;

  /**
   * Architecture for the build
   * @default "x64"
   */
  architecture?: Architecture | null;
}

export interface WindowsExtendMetadata {
  /**
   * Icon of the app
   * @example "./icon.ico"
   */
  icon: string;
  /** Company name embedding */
  companyName?: string;
  /** Legal copyright notice */
  copyright?: string;
  /** Internal file description */
  fileDescription?: string;
  /**
   * Keep the console window attached to the app. Defaults to `false`
   * (GUI subsystem, no console). Enable for debug builds that need stdout.
   */
  console?: boolean;
}

export interface WindowsMetadata extends AppMetadata, WindowsExtendMetadata {}

export interface MacOSExtendMetadata {
  /**
   * Icon of the app
   * @example "./icon.icns"
   */
  icon: string;
  /** App category for the Mac App Store / Finder (e.g., 'public.app-category.developer-tools') */
  category?: string;
  /** Minimum macOS version target */
  minimumSystemVersion?: string;
}

export interface MacOSMetadata extends AppMetadata, MacOSExtendMetadata {}

export interface LinuxExtendMetadata {
  /**
   * Icon of the app
   * @example "./icon.png"
   */
  icon: string;
  /**
   * Desktop file categories
   * @example ['Utility', 'Development']
   */
  categories?: string[];
  /** Generic name of the application */
  genericName?: string;
}

export interface LinuxMetadata extends AppMetadata, LinuxExtendMetadata {}

/**
 * Windows executable metadata for SEA backends that set it while compiling
 * (Bun's `compile.windows`). The Node backend ignores it; the Windows packer
 * patches its output with resedit instead.
 */
export interface WindowsSeaMetadata {
  /** GUI subsystem: no console window */
  hideConsole: boolean;
  icon?: string;
  title: string;
  publisher?: string;
  version: string;
  description: string;
  copyright?: string;
}

export interface SeaOptions {
  bundlePath: string;
  outputDir?: string;
  executableName: string;
  platform: Platform;
  architecture?: Architecture | null;
  windows?: WindowsSeaMetadata;
}
