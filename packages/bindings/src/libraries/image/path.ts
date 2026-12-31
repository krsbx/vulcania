/** Locate the SDL3_image shared library on this machine. */
import { LIBRARY_ENV } from "../../../../../tools/shared/constants.ts";
import { Library } from "../../../../../tools/shared/enums.ts";
import { resolveDylib } from "../../ffi.ts";

const CANDIDATES: Record<string, string[]> = {
  darwin: [
    "/opt/homebrew/lib/libSDL3_image.dylib",
    "/usr/local/lib/libSDL3_image.dylib",
  ],
  linux: ["libSDL3_image.so.0", "libSDL3_image.so"],
  win32: ["SDL3_image.dll"],
};

export function resolveLibrary(): string {
  return resolveDylib(
    Library.SDL3Image,
    LIBRARY_ENV[Library.SDL3Image],
    CANDIDATES[process.platform] ?? []
  );
}
