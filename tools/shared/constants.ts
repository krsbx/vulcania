import { Library } from "./enums.ts";

export const WORKERS_DIR_ENV = "VULCANIA_WORKERS_DIR";

export const LIBRARY_ENV = {
  [Library.SDL3]: "VULCANIA_SDL3_PATH",
  [Library.SDL3Image]: "VULCANIA_SDL3_IMAGE_PATH",
  [Library.SDL3Mixer]: "VULCANIA_SDL3_MIXER_PATH",
  [Library.SDL3Ttf]: "VULCANIA_SDL3_TTF_PATH",
  [Library.SDL3Shadercross]: "VULCANIA_SDL3_SHADERCROSS_PATH",
  [Library.VulcaniaVideo]: "VULCANIA_VIDEO_PATH",
} as const satisfies Record<Library, string>;
