import { describe, expect, it } from "bun:test";
import { Architecture, Library, Platform } from "../../shared/enums.ts";
import type { Release, ReleaseAsset } from "../release/types.ts";
import { getLibraryAssetLink, resolveAssetSuffixes } from "./shared.ts";

function makeAsset(name: string, browser_download_url: string): ReleaseAsset {
  return {
    url: `https://api.example.com/assets/${name}`,
    id: 1,
    node_id: "node",
    name,
    label: "",
    uploader: null,
    content_type: "application/octet-stream",
    state: "uploaded",
    size: 100,
    download_count: 0,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    browser_download_url,
  };
}

function makeRelease(
  tag_name: string,
  published_at: string,
  assets: ReleaseAsset[]
): Release {
  return {
    url: "https://api.example.com/releases/1",
    assets_url: "https://api.example.com/releases/1/assets",
    upload_url: "https://api.example.com/upload{?name,label}",
    html_url: "https://example.com/releases/1",
    id: 1,
    author: {
      login: "bot",
      id: 1,
      node_id: "u1",
      avatar_url: "",
      gravatar_id: "",
      url: "",
      html_url: "",
      followers_url: "",
      following_url: "",
      gists_url: "",
      starred_url: "",
      subscriptions_url: "",
      organizations_url: "",
      repos_url: "",
      events_url: "",
      received_events_url: "",
      type: "Bot",
      user_view_type: "public",
      site_admin: false,
    },
    node_id: "r1",
    tag_name,
    target_commitish: "main",
    name: tag_name,
    draft: false,
    immutable: false,
    prerelease: false,
    created_at: published_at,
    updated_at: published_at,
    published_at,
    assets,
    tarball_url: "",
    zipball_url: "",
    body: "",
  };
}

describe("resolveAssetSuffixes", () => {
  it("falls back to plain suffix on macOS for both arm64 and x64", () => {
    expect(resolveAssetSuffixes(Platform.MacOS, Architecture.ARM64)).toEqual([
      "_macos-arm64.tar.gz",
      "_macos.tar.gz",
    ]);
    expect(resolveAssetSuffixes(Platform.MacOS, Architecture.X64)).toEqual([
      "_macos-x64.tar.gz",
      "_macos.tar.gz",
    ]);
  });

  it("falls back to plain suffix on Linux and Windows for x64 only", () => {
    expect(resolveAssetSuffixes(Platform.Linux, Architecture.X64)).toEqual([
      "_linux-x64.tar.gz",
      "_linux.tar.gz",
    ]);
    expect(resolveAssetSuffixes(Platform.Windows, Architecture.X64)).toEqual([
      "_windows-x64.zip",
      "_windows.zip",
    ]);
    expect(resolveAssetSuffixes(Platform.Linux, Architecture.ARM64)).toEqual([
      "_linux-arm64.tar.gz",
    ]);
    expect(resolveAssetSuffixes(Platform.Windows, Architecture.ARM64)).toEqual([
      "_windows-arm64.zip",
    ]);
  });
});

describe("getLibraryAssetLink", () => {
  it("returns not found when no matching release exists", () => {
    const releases = [makeRelease("SDL3_ttf-3.2.2", "2026-01-01T00:00:00Z", [])];

    expect(
      getLibraryAssetLink(Library.SDL3, releases, {
        platform: Platform.Linux,
        architecture: Architecture.X64,
      })
    ).toEqual({ found: false, timestamp: null, url: null });
  });

  it("prefers arch-specific asset over plain fallback", () => {
    const releases = [
      makeRelease("SDL3-3.4.18", "2026-02-01T00:00:00Z", [
        makeAsset("SDL3_macos.tar.gz", "https://example.com/plain.tar.gz"),
        makeAsset("SDL3_macos-arm64.tar.gz", "https://example.com/arm64.tar.gz"),
      ]),
    ];

    expect(
      getLibraryAssetLink(Library.SDL3, releases, {
        platform: Platform.MacOS,
        architecture: Architecture.ARM64,
      })
    ).toEqual({
      found: true,
      timestamp: "2026-02-01T00:00:00Z",
      url: "https://example.com/arm64.tar.gz",
    });
  });

  it("falls back to plain asset and ignores similarly named cli assets", () => {
    const releases = [
      makeRelease("SDL_shadercross-1.0.0", "2026-03-01T00:00:00Z", [
        makeAsset(
          "SDL_shadercross_macos_cli.tar.gz",
          "https://example.com/cli.tar.gz"
        ),
        makeAsset(
          "SDL_shadercross_macos.tar.gz",
          "https://example.com/plain.tar.gz"
        ),
      ]),
    ];

    expect(
      getLibraryAssetLink(Library.SDL3Shadercross, releases, {
        platform: Platform.MacOS,
        architecture: Architecture.ARM64,
      })
    ).toEqual({
      found: true,
      timestamp: "2026-03-01T00:00:00Z",
      url: "https://example.com/plain.tar.gz",
    });
  });

  it("returns not found when release exists but no matching asset exists", () => {
    const releases = [
      makeRelease("SDL3_image-3.4.8", "2026-04-01T00:00:00Z", [
        makeAsset("SDL3_image_windows.zip", "https://example.com/win.zip"),
      ]),
    ];

    expect(
      getLibraryAssetLink(Library.SDL3Image, releases, {
        platform: Platform.Linux,
        architecture: Architecture.ARM64,
      })
    ).toEqual({ found: false, timestamp: null, url: null });
  });
});
