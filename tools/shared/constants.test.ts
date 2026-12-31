import { describe, expect, it } from "bun:test";
import { LIBRARY_ENV, WORKERS_DIR_ENV } from "./constants.ts";
import { Library } from "./enums.ts";

describe("shared constants", () => {
  it("defines WORKERS_DIR_ENV", () => {
    expect(WORKERS_DIR_ENV).toBe("VULCANIA_WORKERS_DIR");
  });

  it("maps every Library to its env variable name", () => {
    expect(LIBRARY_ENV).toEqual({
      [Library.SDL3]: "VULCANIA_SDL3_PATH",
      [Library.SDL3Image]: "VULCANIA_SDL3_IMAGE_PATH",
      [Library.SDL3Mixer]: "VULCANIA_SDL3_MIXER_PATH",
      [Library.SDL3Ttf]: "VULCANIA_SDL3_TTF_PATH",
      [Library.SDL3Shadercross]: "VULCANIA_SDL3_SHADERCROSS_PATH",
      [Library.VulcaniaVideo]: "VULCANIA_VIDEO_PATH",
    });
  });
});
