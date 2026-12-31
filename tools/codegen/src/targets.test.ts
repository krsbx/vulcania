import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "bun:test";
import { includeDirs, TARGETS, targetIncludeDir } from "./targets.ts";

describe("targets", () => {
  const originalEnv = process.env.VULCANIA_SDL3_INCLUDE;
  const tempDirs: string[] = [];

  afterEach(() => {
    if (originalEnv === undefined) {
      delete process.env.VULCANIA_SDL3_INCLUDE;
    } else {
      process.env.VULCANIA_SDL3_INCLUDE = originalEnv;
    }
    while (tempDirs.length > 0) {
      rmSync(tempDirs.pop()!, { recursive: true, force: true });
    }
  });

  it("registers sdl and all satellite targets", () => {
    expect(Object.keys(TARGETS).sort()).toEqual([
      "image",
      "mixer",
      "sdl",
      "shadercross",
      "ttf",
    ]);
    expect(TARGETS.image?.prefixes).toEqual(["IMG_", "SDL_IMAGE_"]);
  });

  it("uses vendor path by default and respects VULCANIA_SDL3_INCLUDE override", () => {
    delete process.env.VULCANIA_SDL3_INCLUDE;
    const defaultDir = targetIncludeDir(TARGETS.sdl!);
    expect(defaultDir.endsWith(join("vendor", "SDL", "include"))).toBe(true);

    const override = mkdtempSync(join(tmpdir(), "vulcania-targets-test-"));
    tempDirs.push(override);
    process.env.VULCANIA_SDL3_INCLUDE = override;
    expect(targetIncludeDir(TARGETS.sdl!)).toBe(override);
    expect(includeDirs()).toEqual([override]);
  });

  it("throws when include dirs do not exist", () => {
    process.env.VULCANIA_SDL3_INCLUDE = join(
      tmpdir(),
      "definitely-missing-vulcania-headers-dir"
    );
    expect(() => includeDirs()).toThrow("codegen: missing headers in");
  });
});
