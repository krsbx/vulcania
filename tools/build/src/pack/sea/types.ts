import type { Platform } from "../enums.ts";

export interface BackendOptions {
  bundlePath: string;
  outputDir?: string;
  executableName: string;
  platform: Platform;
}
