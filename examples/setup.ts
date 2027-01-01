import {
  getHostPlatform,
  Library,
  resolveLibraryFileName,
} from "@vulcania/build";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const platform = getHostPlatform();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

process.env.VULCANIA_SDL3_IMAGE_PATH = resolve(
  __dirname,
  "ffi",
  resolveLibraryFileName(Library.SDL3Image, platform)
);

process.env.VULCANIA_SDL3_MIXER_PATH = resolve(
  __dirname,
  "ffi",
  resolveLibraryFileName(Library.SDL3Mixer, platform)
);

process.env.VULCANIA_SDL3_PATH = resolve(
  __dirname,
  "ffi",
  resolveLibraryFileName(Library.SDL3, platform)
);

process.env.VULCANIA_SDL3_SHADERCROSS_PATH = resolve(
  __dirname,
  "ffi",
  resolveLibraryFileName(Library.SDL3Shadercross, platform)
);

process.env.VULCANIA_SDL3_TTF_PATH = resolve(
  __dirname,
  "ffi",
  resolveLibraryFileName(Library.SDL3Ttf, platform)
);

process.env.VULCANIA_VIDEO_PATH = resolve(
  __dirname,
  "ffi",
  resolveLibraryFileName(Library.VulcaniaVideo, platform)
);
