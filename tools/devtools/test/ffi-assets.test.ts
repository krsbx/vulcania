import { describe, expect, test } from "bun:test";
import { getLibraryAssetLink } from "../src/ffi/core/shared.ts";
import type { ReleaseListResponse } from "../src/ffi/release/types.ts";
import { Architecture, Library, Platform } from "../src/shared/enums.ts";

/** A release list with just the fields the matcher reads */
function releases(entries: Record<string, string[]>): ReleaseListResponse {
  return Object.entries(entries).map(([tag, names]) => ({
    tag_name: tag,
    published_at: "2026-12-01T00:00:00Z",
    assets: names.map((name) => ({
      name,
      browser_download_url: `https://example.test/${tag}/${name}`,
    })),
  })) as unknown as ReleaseListResponse;
}

const asset = (
  library: Library,
  list: ReleaseListResponse,
  platform: Platform,
  architecture: Architecture
): string | null => getLibraryAssetLink(library, list, { platform, architecture }).url;

const sliced = releases({
  "SDL3-3.4.18": [
    "SDL3_linux.tar.gz",
    "SDL3_macos.tar.gz",
    "SDL3_macos-arm64.tar.gz",
    "SDL3_macos-x64.tar.gz",
    "SDL3_windows.zip",
  ],
  "SDL3_image-3.4.8": ["SDL3_image_macos.tar.gz"],
  "SDL_shadercross-1ff05be": [
    "SDL_shadercross_macos.tar.gz",
    "SDL_shadercross_macos_cli.tar.gz",
  ],
});

describe("getLibraryAssetLink", () => {
  test("picks the arch-specific macOS asset", () => {
    expect(
      asset(Library.SDL3, sliced, Platform.MacOS, Architecture.ARM64)
    ).toEndWith("/SDL3_macos-arm64.tar.gz");
    expect(
      asset(Library.SDL3, sliced, Platform.MacOS, Architecture.X64)
    ).toEndWith("/SDL3_macos-x64.tar.gz");
  });

  test("falls back to the universal macOS asset on older releases", () => {
    expect(
      asset(Library.SDL3Image, sliced, Platform.MacOS, Architecture.ARM64)
    ).toEndWith("/SDL3_image_macos.tar.gz");
  });

  test("never picks the shadercross CLI bundle", () => {
    expect(
      asset(Library.SDL3Shadercross, sliced, Platform.MacOS, Architecture.X64)
    ).toEndWith("/SDL_shadercross_macos.tar.gz");
  });

  test("uses the plain x64 asset on Linux and Windows", () => {
    expect(
      asset(Library.SDL3, sliced, Platform.Linux, Architecture.X64)
    ).toEndWith("/SDL3_linux.tar.gz");
    expect(
      asset(Library.SDL3, sliced, Platform.Windows, Architecture.X64)
    ).toEndWith("/SDL3_windows.zip");
  });

  test("won't hand an x64 Linux/Windows build to arm64", () => {
    expect(
      asset(Library.SDL3, sliced, Platform.Linux, Architecture.ARM64)
    ).toBeNull();
    expect(
      asset(Library.SDL3, sliced, Platform.Windows, Architecture.ARM64)
    ).toBeNull();
  });

  test("prefers an arch-specific Linux asset once one exists", () => {
    const list = releases({
      "SDL3-3.4.20": ["SDL3_linux.tar.gz", "SDL3_linux-arm64.tar.gz"],
    });

    expect(
      asset(Library.SDL3, list, Platform.Linux, Architecture.ARM64)
    ).toEndWith("/SDL3_linux-arm64.tar.gz");
  });

  test("reports a missing release", () => {
    expect(
      getLibraryAssetLink(Library.SDL3Ttf, sliced, {
        platform: Platform.MacOS,
        architecture: Architecture.ARM64,
      })
    ).toEqual({ found: false, timestamp: null, url: null });
  });
});
