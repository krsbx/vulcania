import {
  Library,
  resolveLibraryFileName,
  resolvePlatform,
} from "@vulcania/build";

const platform = resolvePlatform();

process.env.VULCANIA_SDL3_IMAGE_PATH = resolveLibraryFileName(
  Library.SDL3Image,
  platform
);

process.env.VULCANIA_SDL3_MIXER_PATH = resolveLibraryFileName(
  Library.SDL3Mixer,
  platform
);

process.env.VULCANIA_SDL3_PATH = resolveLibraryFileName(Library.SDL3, platform);

process.env.VULCANIA_SDL3_SHADERCROSS_PATH = resolveLibraryFileName(
  Library.SDL3Shadercross,
  platform
);

process.env.VULCANIA_SDL3_TTF_PATH = resolveLibraryFileName(
  Library.SDL3Ttf,
  platform
);
