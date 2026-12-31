import { describe, expect, it } from "bun:test";
import { Architecture, Library, Platform } from "./enums.ts";

describe("shared enums", () => {
  it("defines expected Library values", () => {
    expect(Library).toEqual({
      SDL3: "SDL3",
      SDL3Image: "SDL3_image",
      SDL3Mixer: "SDL3_mixer",
      SDL3Ttf: "SDL3_ttf",
      SDL3Shadercross: "SDL_shadercross",
      VulcaniaVideo: "libvulcania_video",
    });
  });

  it("defines expected Platform values", () => {
    expect(Platform).toEqual({
      Windows: "windows",
      Linux: "linux",
      MacOS: "macos",
    });
  });

  it("defines expected Architecture values", () => {
    expect(Architecture).toEqual({
      X64: "x64",
      ARM64: "arm64",
    });
  });
});
