/** BUN-ONLY backend — mirrors packages/bindings/src/libraries/sdl/bun.ts. */
import { toBunDefs } from "@vulcania/bindings/bun-dialect";
import { dlopen } from "bun:ffi";
import { videoDefs } from "../generated/defs.ts";
import { createVideoFunctions } from "../generated/functions.ts";
import { resolveLibrary } from "./path.ts";

export const videoRaw = dlopen(resolveLibrary(), toBunDefs(videoDefs)).symbols;
export const video = createVideoFunctions(videoRaw);
