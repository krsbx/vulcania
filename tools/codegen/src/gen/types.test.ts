import { describe, expect, it } from "bun:test";
import type { FfiTables } from "../model/index.ts";
import { generateTypes } from "./types.ts";

describe("generateTypes", () => {
  it("emits imported core SDL handles and local handles for satellite targets", () => {
    const tables: FfiTables = {
      enums: [],
      unsafe: [],
      handleTypes: ["IMG_Animation", "SDL_Surface", "SDL_Window"],
      functions: [
        {
          name: "IMG_Load",
          returns: { kind: "pointer", ts: "SDL_Surface | null" },
          args: [{ name: "file", kind: "string", ts: "string | null" }],
        },
      ],
    };

    const out = generateTypes(tables, "Image", ["IMG_", "SDL_IMAGE_"]);
    expect(out).toContain(
      'import type { SDL_Surface, SDL_Window } from "../../sdl/generated/types.ts";'
    );
    expect(out).toContain(
      'export type { SDL_Surface, SDL_Window } from "../../sdl/generated/types.ts";'
    );
    expect(out).toContain(
      'export type IMG_Animation = Pointer & { readonly handle: "IMG_Animation" };'
    );
    expect(out).toContain("export interface ImageSymbols {");
    expect(out).toContain(
      "  IMG_Load(file: string | null): SDL_Surface | null;"
    );
  });

  it("keeps own-prefixed SDL_ handles local and handles empty handleTypes", () => {
    const withOwn = generateTypes(
      {
        enums: [],
        unsafe: [],
        handleTypes: ["SDL_ShaderCross_Context"],
        functions: [],
      },
      "Shadercross",
      ["SDL_ShaderCross_"]
    );
    expect(withOwn).not.toContain('from "../../sdl/generated/types.ts"');
    expect(withOwn).toContain(
      'export type SDL_ShaderCross_Context = Pointer & { readonly handle: "SDL_ShaderCross_Context" };'
    );

    const empty = generateTypes(
      { enums: [], unsafe: [], handleTypes: [], functions: [] },
      "Empty",
      ["E_"]
    );
    expect(empty).toContain("export interface EmptySymbols {");
    expect(empty).not.toContain("readonly handle:");
  });
});
