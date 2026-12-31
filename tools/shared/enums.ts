/**
 * Constants shared by the tools packages (build, devtools, cli).
 *
 * Not a package: each consumer imports this file by relative path and its
 * build inlines it — the JS through tsdown, the declarations through
 * `bundleTypes` — so every published package stays self-contained while
 * this file stays the one source of truth.
 *
 * Keep it to plain `as const` data and pure functions. Each package ships
 * its own inlined copy, which is only interchangeable because these are
 * plain string values — no classes, symbols or `instanceof` checks.
 */

export const Library = {
  SDL3: "SDL3",
  SDL3Image: "SDL3_image",
  SDL3Mixer: "SDL3_mixer",
  SDL3Ttf: "SDL3_ttf",
  SDL3Shadercross: "SDL_shadercross",
  VulcaniaVideo: "libvulcania_video",
} as const;

export type Library = (typeof Library)[keyof typeof Library];

export const Platform = {
  Windows: "windows",
  Linux: "linux",
  MacOS: "macos",
} as const;

export type Platform = (typeof Platform)[keyof typeof Platform];

export const Architecture = {
  X64: "x64",
  ARM64: "arm64",
} as const;

export type Architecture = (typeof Architecture)[keyof typeof Architecture];
