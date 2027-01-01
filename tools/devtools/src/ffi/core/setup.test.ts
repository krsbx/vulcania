import { afterEach, describe, expect, it, spyOn } from "bun:test";
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Architecture, Library, Platform } from "../../shared/enums.ts";
import { setupFfiCopy } from "./setup.ts";

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "vulcania-setup-"));
  tempDirs.push(dir);
  return dir;
}

function makeTarGz(fileName: string): Uint8Array {
  const dir = makeTempDir();
  const payload = join(dir, fileName);
  const archive = join(dir, "archive.tar.gz");
  writeFileSync(payload, "lib");
  execFileSync("tar", ["-czf", archive, "-C", dir, fileName]);
  return new Uint8Array(readFileSync(archive));
}

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe("setupFfiCopy", () => {
  it("skips GitHub API when all libraries are already installed", async () => {
    const dest = makeTempDir();
    writeFileSync(join(dest, "libSDL3.0.dylib"), "");
    writeFileSync(join(dest, "libSDL3_image.0.4.8.dylib"), "");
    writeFileSync(join(dest, "libSDL3_ttf.0.2.2.dylib"), "");
    writeFileSync(join(dest, "libSDL3_mixer.0.2.4.dylib"), "");
    writeFileSync(join(dest, "libSDL3_shadercross.dylib"), "");
    writeFileSync(join(dest, "libVulcania_video.dylib"), "");

    const logSpy = spyOn(console, "log").mockImplementation(() => {});
    const fetchSpy = spyOn(globalThis, "fetch").mockRejectedValue(
      new Error("should not fetch")
    );
    try {
      const result = await setupFfiCopy({ dest });
      expect(result).toEqual({});
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      fetchSpy.mockRestore();
      logSpy.mockRestore();
    }
  });

  it("downloads missing, warns on missing asset, and skips disabled library", async () => {
    const dest = makeTempDir();
    writeFileSync(join(dest, "libSDL3_image.0.4.8.dylib"), "");
    writeFileSync(join(dest, "libSDL3_mixer.0.2.4.dylib"), "");
    writeFileSync(join(dest, "libSDL3_shadercross.dylib"), "");
    writeFileSync(join(dest, "libVulcania_video.dylib"), "");

    const sdlArchive = makeTarGz("libSDL3.0.dylib");
    const releases = [
      {
        tag_name: "SDL3-3.4.18",
        published_at: "2026-01-01T00:00:00Z",
        assets: [
          {
            name: "SDL3_macos-arm64.tar.gz",
            browser_download_url: "https://example.com/SDL3_macos-arm64.tar.gz",
          },
        ],
      },
      {
        tag_name: "SDL3_ttf-3.2.2",
        published_at: "2026-01-01T00:00:00Z",
        assets: [],
      },
    ];

    const logSpy = spyOn(console, "log").mockImplementation(() => {});
    const warnSpy = spyOn(console, "warn").mockImplementation(() => {});
    const fetchSpy = spyOn(globalThis, "fetch").mockImplementation(
      (async (input: string | URL | Request) => {
        const url = String(input);
        if (url.includes("api.github.com")) {
          return new Response(JSON.stringify(releases), { status: 200 });
        }
        return new Response(Buffer.from(sdlArchive), { status: 200 });
      }) as unknown as typeof fetch
    );

    try {
      const result = await setupFfiCopy({
        dest,
        target: { platform: Platform.MacOS, architecture: Architecture.ARM64 },
        libraries: { [Library.SDL3Ttf]: false },
      });

      expect(result[Library.SDL3]?.found).toBe(true);
      expect(result[Library.SDL3Ttf]?.found).toBe(false);
      expect(existsSync(join(dest, "libSDL3.0.dylib"))).toBe(true);
      expect(existsSync(join(dest, "SDL3.tar.gz"))).toBe(false);
      expect(warnSpy).toHaveBeenCalledTimes(1);
    } finally {
      fetchSpy.mockRestore();
      warnSpy.mockRestore();
      logSpy.mockRestore();
    }
  });

  it("skips download when asset is found but explicitly disabled", async () => {
    const dest = makeTempDir();
    writeFileSync(join(dest, "libSDL3_image.0.4.8.dylib"), "");
    writeFileSync(join(dest, "libSDL3_ttf.0.2.2.dylib"), "");
    writeFileSync(join(dest, "libSDL3_mixer.0.2.4.dylib"), "");
    writeFileSync(join(dest, "libSDL3_shadercross.dylib"), "");
    writeFileSync(join(dest, "libVulcania_video.dylib"), "");

    const releases = [
      {
        tag_name: "SDL3-3.4.18",
        published_at: "2026-01-01T00:00:00Z",
        assets: [
          {
            name: "SDL3_macos-arm64.tar.gz",
            browser_download_url: "https://example.com/SDL3_macos-arm64.tar.gz",
          },
        ],
      },
    ];

    const logSpy = spyOn(console, "log").mockImplementation(() => {});
    const fetchSpy = spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify(releases), { status: 200 })
    );
    try {
      const result = await setupFfiCopy({
        dest,
        target: { platform: Platform.MacOS, architecture: Architecture.ARM64 },
        libraries: { [Library.SDL3]: false },
      });
      expect(result[Library.SDL3]?.found).toBe(true);
      expect(fetchSpy).toHaveBeenCalledTimes(1);
    } finally {
      fetchSpy.mockRestore();
      logSpy.mockRestore();
    }
  });

  it("throws when archive unpacks without the expected library", async () => {
    const dest = makeTempDir();
    writeFileSync(join(dest, "libSDL3_image.0.4.8.dylib"), "");
    writeFileSync(join(dest, "libSDL3_ttf.0.2.2.dylib"), "");
    writeFileSync(join(dest, "libSDL3_mixer.0.2.4.dylib"), "");
    writeFileSync(join(dest, "libSDL3_shadercross.dylib"), "");
    writeFileSync(join(dest, "libVulcania_video.dylib"), "");

    const wrongArchive = makeTarGz("unrelated.txt");
    const releases = [
      {
        tag_name: "SDL3-3.4.18",
        published_at: "2026-01-01T00:00:00Z",
        assets: [
          {
            name: "SDL3_macos-arm64.tar.gz",
            browser_download_url: "https://example.com/SDL3_macos-arm64.tar.gz",
          },
        ],
      },
    ];

    const logSpy = spyOn(console, "log").mockImplementation(() => {});
    const fetchSpy = spyOn(globalThis, "fetch").mockImplementation(
      (async (input: string | URL | Request) => {
        const url = String(input);
        if (url.includes("api.github.com")) {
          return new Response(JSON.stringify(releases), { status: 200 });
        }
        return new Response(Buffer.from(wrongArchive), { status: 200 });
      }) as unknown as typeof fetch
    );

    try {
      await expect(
        setupFfiCopy({
          dest,
          target: {
            platform: Platform.MacOS,
            architecture: Architecture.ARM64,
          },
        })
      ).rejects.toThrow("unpacked https://example.com/SDL3_macos-arm64.tar.gz");
    } finally {
      fetchSpy.mockRestore();
      logSpy.mockRestore();
    }
  });
});
