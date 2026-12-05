import type { Platform } from "./enums.ts";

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
}

export interface WindowsMetadata extends AppMetadata {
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

export interface MacOSMetadata extends AppMetadata {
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

export interface LinuxMetadata extends AppMetadata {
  /**
   * Desktop file categories
   * @example ['Utility', 'Development']
   */
  categories?: string[];
  /** Generic name of the application */
  genericName?: string;
}

export interface SeaOptions {
  bundlePath: string;
  outputDir?: string;
  executableName: string;
  platform: Platform;
}
