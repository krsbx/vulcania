import { Architecture, type Library, Platform } from "../../shared/enums.ts";
import {
  getAssetExtension,
  getHostArchitecture,
  getHostPlatform,
} from "../../shared/utils.ts";
import type { ReleaseListResponse } from "../release/types.ts";

export type LibraryAsset =
  | {
      found: false;
      timestamp: null;
      url: null;
    }
  | {
      found: true;
      timestamp: string;
      url: string;
    };

/** The platform and CPU the libraries are downloaded for */
export interface LibraryTarget {
  /** @default the host platform */
  platform?: Platform;
  /** @default the host architecture */
  architecture?: Architecture;
}

/**
 * Asset name suffixes to try, best first. The arch-specific asset
 * (`SDL3_macos-arm64.tar.gz`) wins; the plain one (`SDL3_macos.tar.gz`) is
 * only a fallback where it covers the architecture: universal2 on macOS,
 * x64 on Linux and Windows (the `_linux-arm64` / `_windows-arm64` assets
 * cover their arches on their own, so they never fall back). Older
 * releases and SDL_shadercross only have the plain asset.
 */
export function resolveAssetSuffixes(
  platform: Platform,
  architecture: Architecture
): string[] {
  const extension = getAssetExtension(platform);
  const suffixes = [`_${platform}-${architecture}${extension}`];

  if (platform === Platform.MacOS || architecture === Architecture.X64) {
    suffixes.push(`_${platform}${extension}`);
  }

  return suffixes;
}

export function getLibraryAssetLink(
  library: Library,
  releases: ReleaseListResponse,
  target: LibraryTarget = {}
): LibraryAsset {
  // Tags look like `SDL3_ttf-3.2.2`; the trailing `-` keeps `SDL3` from
  // matching `SDL3_image-*` / `SDL3_ttf-*` releases
  const release = releases.find((item) =>
    item.tag_name.startsWith(`${library}-`)
  );
  const platform = target.platform ?? getHostPlatform();
  const architecture = target.architecture ?? getHostArchitecture();

  if (!release) {
    return { found: false, timestamp: null, url: null };
  }

  // Exact names, so `SDL_shadercross_macos_cli.tar.gz` is never picked
  let url: string | undefined;

  for (const suffix of resolveAssetSuffixes(platform, architecture)) {
    url = release.assets.find(
      (asset) => asset.name === `${library}${suffix}`
    )?.browser_download_url;

    if (url) break;
  }

  if (!url) {
    return { found: false, timestamp: null, url: null };
  }

  return {
    found: true,
    timestamp: release.published_at,
    url,
  };
}
