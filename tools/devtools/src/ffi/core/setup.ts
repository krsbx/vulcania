import { mkdir, readdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { Library } from "../../shared/enums.ts";
import {
  getAssetExtension,
  getHostArchitecture,
  getHostPlatform,
} from "../../shared/utils.ts";
import { downloadFile } from "../downloader.ts";
import { getReleases } from "../release/index.ts";
import { unpack } from "../unpack.ts";
import {
  getLibraryAssetLink,
  type LibraryAsset,
  type LibraryTarget,
  resolveAssetSuffixes,
} from "./shared.ts";

/**
 * File stem of the shared library when it differs from the release tag
 * prefix (`SDL_shadercross-<sha>` ships `libSDL3_shadercross.*`).
 */
const FILE_STEM: Partial<Record<Library, string>> = {
  [Library.SDL3Shadercross]: "SDL3_shadercross",
};

/**
 * Matches an installed shared library for `library`, e.g. `libSDL3.0.dylib`,
 * `libSDL3.so.0` or `SDL3.dll` — but not `libSDL3_image...` nor a leftover
 * archive from an interrupted run.
 */
function isInstalled(library: string, files: string[]): boolean {
  const pattern = new RegExp(
    `^(lib)?${library}\\.(.*\\.)?(dylib|so|dll)(\\.|$)`
  );

  return files.some((file) => pattern.test(file));
}

export interface SetupFfiCopyOptions {
  dest: string;
  /**
   * Gihub repository owner that contains the pre-built FFI
   * @default "krsbx"
   */
  owner?: string;
  /**
   * Gihub repository that contains the pre-built FFI
   * @default "vulcania"
   */
  repo?: string;
  target?: LibraryTarget;
  libraries?: Partial<Record<Library, boolean>>;
}

/**
 * Downloads the native libraries vulcania needs into `dest`, skipping the
 * ones already there. `target` picks the platform/CPU (host by default):
 * set it to fetch libraries for packing another target, e.g.
 * `{ architecture: "x64" }` on an Apple Silicon Mac.
 */
export async function setupFfiCopy(
  options: SetupFfiCopyOptions
): Promise<Partial<Record<Library, LibraryAsset>>> {
  const { dest, owner = "krsbx", repo = "vulcania", target = {} } = options;

  await mkdir(dest, { recursive: true });

  const existingFiles = await readdir(dest);

  const missing = Object.values(Library).filter((library) => {
    if (!isInstalled(FILE_STEM[library] ?? library, existingFiles)) return true;

    console.log(`${library} already exists in ${dest}, skipping`);
    return false;
  });

  // Everything is already installed, no need to hit the GitHub API
  if (!missing.length) return {};

  const releases = await getReleases(owner, repo);

  const assets = Object.fromEntries(
    missing.map((library) => [
      library,
      getLibraryAssetLink(library, releases, target),
    ])
  );

  const platform = target.platform ?? getHostPlatform();
  const architecture = target.architecture ?? getHostArchitecture();
  const extension = getAssetExtension(platform);

  await Promise.all(
    missing.map(async (library) => {
      const asset = assets[library]!;

      if (!asset.found) {
        // Name the exact assets that were looked for — usually the target
        // is ahead of the releases (CI hasn't published the arch yet)
        console.warn(
          `${library} has no release asset for ${platform}-${architecture} ` +
            `(looked for ${resolveAssetSuffixes(platform, architecture)
              .map((suffix) => `${library}${suffix}`)
              .join(", ")}), skipping`
        );
        return;
      }

      const archive = join(dest, `${library}${extension}`);

      // Skip library download only if the libraries on the options is not specified
      // or the libraries is specified to be downloaded and `false`
      const skipping =
        !options.libraries ||
        (options.libraries[library] != null && !options.libraries[library]);

      if (skipping) return;

      try {
        await downloadFile(asset.url, archive);
        await unpack(archive, dest);
      } finally {
        await rm(archive, { force: true });
      }

      // Don't report success unless the library actually landed in `dest`
      const unpackedFiles = await readdir(dest);
      const stem = FILE_STEM[library] ?? library;

      if (!isInstalled(stem, unpackedFiles)) {
        throw new Error(
          `${library}: unpacked ${asset.url} but no ${stem} library is in ${dest} (found: ${unpackedFiles.join(", ") || "nothing"})`
        );
      }
    })
  );

  return assets;
}
