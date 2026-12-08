// Auto inject library paths — resolved relative to the executable so a
// packed app finds its dylibs wherever the ffi folder is installed
// next to it. Filenames come from the per-platform table in the
// resolver (pinned to version.lock — update it on a dylib bump).
import { realpathSync } from "node:fs";
import { resolve } from "node:path";
import { LIBRARY_ENV, WORKERS_DIR_ENV } from "../../../../shared/constants.ts";
import { Library } from "../enums.ts";
import {
  getHostPlatform,
  resolveLibraryFileName,
  resolveRelativeLibraryDir,
  resolveRelativeWorkerDir,
} from "../resolver.ts";

const platform = getHostPlatform();
const execPath = realpathSync(process.execPath);

process.env[WORKERS_DIR_ENV] = resolve(
  execPath,
  resolveRelativeWorkerDir(platform)
);

for (const library of Object.values(Library)) {
  process.env[LIBRARY_ENV[library]] = resolve(
    execPath,
    resolveRelativeLibraryDir(platform),
    resolveLibraryFileName(library, platform)
  );
}
