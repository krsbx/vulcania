/**
 * Host platform/architecture helpers shared by the tools packages (build,
 * devtools, cli).
 *
 * Not a package: each consumer imports this file by relative path and its
 * build inlines it (JS through tsdown, declarations through `bundleTypes`),
 * matching `tools/shared/enums.ts`.
 */
import { Architecture, Platform } from "./enums.ts";

export function getHostPlatform(): Platform {
  switch (process.platform) {
    case "win32":
      return Platform.Windows;

    case "darwin":
      return Platform.MacOS;

    case "linux":
      return Platform.Linux;

    default:
      throw new Error(`Unsupported platform: ${process.platform}!`);
  }
}

export function getHostArchitecture(): Architecture {
  switch (process.arch) {
    case "x64":
      return Architecture.X64;

    case "arm64":
      return Architecture.ARM64;

    default:
      throw new Error(`Unsupported architecture: ${process.arch}!`);
  }
}
