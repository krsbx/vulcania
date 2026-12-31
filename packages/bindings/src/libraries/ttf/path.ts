/** Locate the SDL3_ttf shared library on this machine. */
import { LIBRARY_ENV } from "../../../../../tools/shared/constants.ts";
import { Library } from "../../../../../tools/shared/enums.ts";
import { resolveDylib } from "../../ffi.ts";

const CANDIDATES: Record<string, string[]> = {
  darwin: [
    "/opt/homebrew/lib/libSDL3_ttf.dylib",
    "/usr/local/lib/libSDL3_ttf.dylib",
  ],
  linux: ["libSDL3_ttf.so.0", "libSDL3_ttf.so"],
  win32: ["SDL3_ttf.dll"],
};

export function resolveLibrary(): string {
  return resolveDylib(
    Library.SDL3Ttf,
    LIBRARY_ENV[Library.SDL3Ttf],
    CANDIDATES[process.platform] ?? []
  );
}
