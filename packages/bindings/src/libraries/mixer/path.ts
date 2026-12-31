/** Locate the SDL3_mixer shared library on this machine. */
import { LIBRARY_ENV } from "../../../../../tools/shared/constants.ts";
import { Library } from "../../../../../tools/shared/enums.ts";
import { resolveDylib } from "../../ffi.ts";

const CANDIDATES: Record<string, string[]> = {
  darwin: [
    "/opt/homebrew/lib/libSDL3_mixer.dylib",
    "/usr/local/lib/libSDL3_mixer.dylib",
  ],
  linux: ["libSDL3_mixer.so.0", "libSDL3_mixer.so"],
  win32: ["SDL3_mixer.dll"],
};

export function resolveLibrary(): string {
  return resolveDylib(
    Library.SDL3Mixer,
    LIBRARY_ENV[Library.SDL3Mixer],
    CANDIDATES[process.platform] ?? []
  );
}
