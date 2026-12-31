import { describe, expect, it } from "bun:test";
import type { FfiTables } from "../model/index.ts";
import { summarizeUnsafe } from "./report.ts";

function makeTables(unsafe: FfiTables["unsafe"]): FfiTables {
  return { functions: [], unsafe, enums: [], handleTypes: [] };
}

describe("summarizeUnsafe", () => {
  it("returns empty string when no unsafe functions exist", () => {
    expect(summarizeUnsafe(makeTables([]))).toBe("");
  });

  it("formats all unsafe entries when count <= limit", () => {
    const out = summarizeUnsafe(
      makeTables([
        { name: "SDL_A", reason: "variadic" },
        { name: "SDL_B", reason: "struct" },
      ]),
      5
    );
    expect(out).toBe(
      "\nFFI-unsafe (excluded): 2\n  SDL_A: variadic\n  SDL_B: struct"
    );
  });

  it("truncates and appends overflow line when count > limit", () => {
    const out = summarizeUnsafe(
      makeTables([
        { name: "SDL_A", reason: "variadic" },
        { name: "SDL_B", reason: "struct" },
        { name: "SDL_C", reason: "callback" },
      ]),
      2
    );
    expect(out).toBe(
      "\nFFI-unsafe (excluded): 3\n  SDL_A: variadic\n  SDL_B: struct\n  … and 1 more"
    );
  });
});
