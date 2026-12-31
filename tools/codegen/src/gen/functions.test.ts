import { describe, expect, it } from "bun:test";
import type { FfiTables } from "../model/index.ts";
import { generateFunctions } from "./functions.ts";

describe("generateFunctions", () => {
  it("imports only referenced Pointer/AnyPointer/handle types and emits zero-arg and object-param wrappers", () => {
    const tables: FfiTables = {
      enums: [],
      unsafe: [],
      handleTypes: ["SDL_Window", "SDL_Unused"],
      functions: [
        {
          name: "SDL_Quit",
          returns: { kind: "void", ts: "void" },
          args: [],
        },
        {
          name: "SDL_UsePtr",
          returns: { kind: "pointer", ts: "Pointer | null" },
          args: [
            { name: "win", kind: "pointer", ts: "SDL_Window | null" },
            { name: "data", kind: "pointer", ts: "AnyPointer | null" },
          ],
        },
      ],
    };

    const out = generateFunctions(tables, "Sdl");
    expect(out).toContain(
      'import type { AnyPointer, Pointer, SDL_Window, SdlSymbols } from "./types.ts";'
    );
    expect(out).not.toContain("SDL_Unused");
    expect(out).toContain("  SDL_Quit(): void;");
    expect(out).toContain(
      "  SDL_UsePtr(opts: { win: SDL_Window | null; data: AnyPointer | null }): Pointer | null;"
    );
    expect(out).toContain("    SDL_Quit: () => symbols.SDL_Quit(),");
    expect(out).toContain(
      "    SDL_UsePtr: (opts) => symbols.SDL_UsePtr(opts.win, opts.data),"
    );
    expect(out).toContain("export function asSdlSymbols<");
    expect(out).toContain("export function createSdlFunctions(");
  });

  it("omits unused Pointer and AnyPointer imports", () => {
    const out = generateFunctions(
      {
        enums: [],
        unsafe: [],
        handleTypes: [],
        functions: [
          {
            name: "SDL_Ping",
            returns: { kind: "i32", ts: "number" },
            args: [],
          },
        ],
      },
      "Sdl"
    );
    expect(out).toContain('import type { SdlSymbols } from "./types.ts";');
  });
});
