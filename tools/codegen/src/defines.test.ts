import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "bun:test";
import { scanNumericDefines } from "./defines.ts";

describe("scanNumericDefines", () => {
  const root = mkdtempSync(join(tmpdir(), "vulcania-defines-test-"));
  const sub = join(root, "SDL3");

  afterAll(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it("scans numeric, hex, wrapped, shift, float, negative, and C-macro defines and skips non-numeric", () => {
    mkdirSync(sub, { recursive: true });
    writeFileSync(join(sub, "ignore.txt"), "#define SDL_IGNORED 1\n");
    writeFileSync(
      join(sub, "first.h"),
      [
        "#define OTHER_FLAG 1",
        "#define SDL_DEC 42u",
        "#define SDL_NEG -7",
        "#define SDL_HEX 0x20UL /* comment */",
        "#define SDL_WRAP SDL_UINT64_C(0x100)",
        "#define SDL_SHIFT (1u << 30)",
        "#define SDL_SHIFT_BAD (FOO << 2)",
        "#define SDL_FLOAT 3.5f",
        "#define SDL_EPS FLT_EPSILON",
        "#define SDL_BAD foo(bar)",
        "#define SDL_DEC 999",
      ].join("\n")
    );
    writeFileSync(
      join(sub, "second.h"),
      ["#define SDL_ALPHA 1", "#define SDLK_A 0x61"].join("\n")
    );

    const res = scanNumericDefines(root, "SDL3", ["SDL_", "SDLK_"]);
    expect(res.skipped).toBe(2);
    expect(res.defines).toEqual([
      { name: "SDL_ALPHA", value: 1, hex: false },
      { name: "SDL_DEC", value: 42, hex: false },
      { name: "SDL_EPS", value: 2 ** -23, hex: false },
      { name: "SDL_FLOAT", value: 3.5, hex: false },
      { name: "SDL_HEX", value: 0x20, hex: true },
      { name: "SDL_NEG", value: -7, hex: false },
      { name: "SDL_SHIFT", value: 2 ** 30, hex: false },
      { name: "SDL_WRAP", value: 0x100, hex: true },
      { name: "SDLK_A", value: 0x61, hex: true },
    ]);
  });
});
