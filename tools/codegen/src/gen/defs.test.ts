import { describe, expect, it } from "bun:test";
import type { FfiTables } from "../model/index.ts";
import { generateDefs } from "./defs.ts";

describe("generateDefs", () => {
  it("emits backend-neutral dlopen table for zero-arg and multi-arg functions", () => {
    const tables: FfiTables = {
      enums: [],
      unsafe: [],
      handleTypes: [],
      functions: [
        {
          name: "SDL_Quit",
          returns: { kind: "void", ts: "void" },
          args: [],
        },
        {
          name: "SDL_SetTitle",
          returns: { kind: "bool", ts: "boolean" },
          args: [
            { name: "win", kind: "pointer", ts: "SDL_Window | null" },
            { name: "title", kind: "string", ts: "string | null" },
            { name: "code", kind: "i32", ts: "number" },
          ],
        },
      ],
    };

    const out = generateDefs(tables, "SDL3 headers", "sdlDefs");
    expect(out).toContain('import type { FunctionSignature } from "node:ffi";');
    expect(out).toContain("export const sdlDefs = {");
    expect(out).toContain(
      '  SDL_Quit: { arguments: [], return: "void" },'
    );
    expect(out).toContain(
      '  SDL_SetTitle: { arguments: ["pointer", "string", "int32"], return: "bool" },'
    );
    expect(out).toContain(
      "} as const satisfies Record<string, FunctionSignature>;"
    );
  });
});
