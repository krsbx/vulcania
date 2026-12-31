/** Locate `libvulcania_video` on this machine — mirrors libraries/sdl/path.ts. */
import { resolveDylib } from "@vulcania/bindings";
import { VideoErrorCode } from "../enums.ts";
import { VideoError } from "../error.ts";

const LIB_ENV = "VULCANIA_VIDEO_PATH";

const CANDIDATES: Record<string, string[]> = {
  darwin: ["libvulcania_video.dylib"],
  linux: ["libvulcania_video.so"],
  win32: ["vulcania_video.dll"],
};

export function resolveLibrary(): string {
  try {
    return resolveDylib(
      "Vulcania Video",
      LIB_ENV,
      CANDIDATES[process.platform] ?? []
    );
  } catch (err) {
    throw new VideoError(
      VideoErrorCode.MissingDecoder,
      err instanceof Error ? err.message : String(err),
      { cause: err }
    );
  }
}
