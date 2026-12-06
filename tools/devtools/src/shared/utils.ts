import { Architecture, AssetExtension, Platform } from "./enums.ts";

export function resolvePlatform(): Platform {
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

export function resolveAssetExtension(platform: Platform): AssetExtension {
  switch (platform) {
    case Platform.Windows:
      return AssetExtension.Windows;

    case Platform.Linux:
      return AssetExtension.Linux;

    case Platform.MacOS:
      return AssetExtension.MacOS;

    default:
      throw new Error(`Unsupported platform: ${platform}!`);
  }
}

export function resolveArchitecture(): Architecture {
  switch (process.arch) {
    case "x64":
      return Architecture.X64;

    case "arm64":
      return Architecture.ARM64;

    default:
      throw new Error(`Unsupported architecture: ${process.arch}!`);
  }
}
