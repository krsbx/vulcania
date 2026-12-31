import { describe, expect, it } from "bun:test";
import type { FfiTables } from "../model/index.ts";
import { generateFfiConstants } from "./constants.ts";

describe("generateFfiConstants", () => {
  it("emits enums without defines section when defines is omitted", () => {
    const tables: FfiTables = {
      functions: [],
      unsafe: [],
      handleTypes: [],
      enums: [
        {
          cName: "SDL_Mode",
          tsName: "Mode",
          constants: [
            { name: "SDL_MODE_A", value: 0 },
            { name: "SDL_MODE_B", value: 1 },
          ],
        },
      ],
    };
    const out = generateFfiConstants(tables, "SDL3 headers");
    expect(out).toContain("export const Mode = {");
    expect(out).toContain("  SDL_MODE_A: 0,");
    expect(out).toContain("  SDL_MODE_B: 1,");
    expect(out).not.toContain("Numeric #define constants");
  });

  it("emits decimal and hex defines under the requested export name", () => {
    const tables: FfiTables = {
      functions: [],
      unsafe: [],
      handleTypes: [],
      enums: [],
    };
    const out = generateFfiConstants(
      tables,
      "SDL3 headers",
      [
        { name: "SDL_FLAG_HEX", value: 0x20, hex: true },
        { name: "SDL_FLAG_DEC", value: 42, hex: false },
      ],
      "SdlDefines"
    );
    expect(out).toContain("export const SdlDefines = {");
    expect(out).toContain("  SDL_FLAG_HEX: 0x20,");
    expect(out).toContain("  SDL_FLAG_DEC: 42,");
  });
});
