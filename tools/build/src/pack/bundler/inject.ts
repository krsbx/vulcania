// Auto inject library paths — resolved relative to the executable so a
// packed app finds its dylibs wherever the ffi folder is installed
// next to it. Filenames come from the per-platform table in the
// resolver (pinned to version.lock — update it on a dylib bump).
import { realpathSync } from "node:fs";
import { resolve } from "node:path";
import { LIBRARY_ENV } from "../../../../shared/constants.ts";
import { Library } from "../enums.ts";
import {
  getHostPlatform,
  resolveLibraryFileName,
  resolveRelativeLibraryDir,
} from "../resolver.ts";

const platform = getHostPlatform();

for (const library of Object.values(Library)) {
  process.env[LIBRARY_ENV[library]] = resolve(
    realpathSync(process.execPath),
    resolveRelativeLibraryDir(platform),
    resolveLibraryFileName(library, platform)
  );
}
