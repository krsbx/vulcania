import { AssetExtension, Platform } from "./enums.ts";

export {
  getHostArchitecture,
  getHostPlatform,
} from "../../../shared/host.ts";

export function getAssetExtension(platform: Platform): AssetExtension {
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
