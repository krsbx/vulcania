/** NODE-ONLY backend — mirrors packages/bindings/src/libraries/sdl/node.ts. */
import { wrapStringReturns } from "@vulcania/bindings/string-returns";
import { dlopen } from "node:ffi";
import { videoDefs } from "../generated/defs.ts";
import { createVideoFunctions } from "../generated/functions.ts";
import { resolveLibrary } from "./path.ts";

export const videoRaw = wrapStringReturns(
  videoDefs,
  dlopen(resolveLibrary(), videoDefs).functions
);
export const video = createVideoFunctions(videoRaw);
