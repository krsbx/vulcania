import { describe, expect, it, mock } from "bun:test";
import * as realPointers from "./pointers.ts";
import {
  type CEnumDecl,
  type CFunctionDecl,
  type CHeaderDecl,
  type CStructDecl,
  type CTypeDecl,
  type CTypedefDecl,
  DeclarationKind,
} from "../clang/types.ts";
import { buildFfiTables } from "./tables.ts";

function ctype(overrides: Partial<CTypeDecl> = {}): CTypeDecl {
  return {
    name: "int",
    isConst: false,
    pointerDepth: 0,
    arraySize: null,
    isFunctionPointer: null,
    ...overrides,
  };
}

function fn(
  name: string,
  returnType: CTypeDecl,
  params: { name: string; type: CTypeDecl }[] = [],
  variadic = false
): CFunctionDecl {
  return {
    kind: DeclarationKind.FUNCTION,
    name,
    returnType,
    params,
    variadic,
    loc: { line: 1, column: 1 },
    doc: null,
  };
}

describe("buildFfiTables", () => {
  it("builds safe functions, records unsafe exclusions, resolves aliases/enums/handles, and escapes reserved names", () => {
    const declarations: (
      | CFunctionDecl
      | CEnumDecl
      | CStructDecl
      | CTypedefDecl
    )[] = [
      {
        kind: DeclarationKind.TYPEDEF,
        name: "WinAlias",
        underlyingType: ctype({ name: "SDL_Texture" }),
        tag: null,
        loc: { line: 1, column: 1 },
        doc: null,
      },
      {
        kind: DeclarationKind.ENUM,
        name: "SDL_Mode",
        constants: [
          { name: "SDL_MODE_A", value: 1, valueKnown: true },
          { name: "SDL_MODE_MISSING", value: 0, valueKnown: false },
        ],
        isOpaque: false,
        loc: { line: 2, column: 1 },
        doc: null,
      },
      {
        kind: DeclarationKind.STRUCT,
        name: "SDL_Texture",
        fields: [],
        isOpaque: false,
        loc: { line: 3, column: 1 },
        doc: null,
      },
      {
        kind: DeclarationKind.STRUCT,
        name: "SDL_Data",
        fields: [],
        isOpaque: false,
        loc: { line: 4, column: 1 },
        doc: null,
      },
      // Non-prefixed function ignored in pass 2
      fn("Other_Fn", ctype({ name: "void" })),
      // Host-only SDL_system.h function skipped for OS-neutral codegen
      fn("SDL_SetLinuxThreadPriority", ctype({ name: "bool" })),
      // Variadic excluded
      fn("SDL_Log", ctype({ name: "void" }), [], true),
      // Returns struct by value excluded
      fn("SDL_RetStruct", ctype({ name: "SDL_Data" })),
      // Returns function pointer excluded
      fn(
        "SDL_RetFnPtr",
        ctype({ name: "void", pointerDepth: 1, isFunctionPointer: true })
      ),
      // Param struct by value excluded
      fn("SDL_ParamStruct", ctype({ name: "void" }), [
        { name: "d", type: ctype({ name: "SDL_Data" }) },
      ]),
      // Param function pointer excluded
      fn("SDL_ParamFnPtr", ctype({ name: "void" }), [
        {
          name: "cb",
          type: ctype({
            name: "void",
            pointerDepth: 1,
            isFunctionPointer: true,
          }),
        },
      ]),
      // Returns pointer through alias → brands SDL_Texture
      fn("SDL_CreateTex", ctype({ name: "WinAlias", pointerDepth: 1 }), [
        { name: "default", type: ctype({ name: "int" }) },
        {
          name: "data",
          type: ctype({ name: "SDL_Data", pointerDepth: 1 }),
        },
      ]),
      // Returns scalar, takes pointer handle
      fn("SDL_UseTex", ctype({ name: "SDL_Mode" }), [
        { name: "tex", type: ctype({ name: "SDL_Texture", pointerDepth: 1 }) },
      ]),
    ];
    const header: CHeaderDecl = {
      kind: DeclarationKind.HEADER,
      filename: "SDL.h",
      declarations,
    };

    const tables = buildFfiTables(header, { namePrefixes: ["SDL_"] });
    expect(tables.handleTypes).toEqual(["SDL_Texture"]);
    expect(tables.functions).toEqual([
      {
        name: "SDL_CreateTex",
        returns: { kind: "pointer", ts: "SDL_Texture | null" },
        args: [
          { name: "_default", kind: "i32", ts: "number" },
          {
            name: "data",
            kind: "pointer",
            ts: "ArrayBufferView | ArrayBuffer | null",
          },
        ],
      },
      {
        name: "SDL_UseTex",
        returns: { kind: "i32", ts: "number" },
        args: [{ name: "tex", kind: "pointer", ts: "SDL_Texture | null" }],
      },
    ]);
    expect(tables.unsafe).toEqual([
      { name: "SDL_Log", reason: "variadic" },
      { name: "SDL_RetStruct", reason: 'returns "SDL_Data" by value' },
      { name: "SDL_RetFnPtr", reason: 'returns "void" by value' },
      {
        name: "SDL_ParamStruct",
        reason: 'param "d" is "SDL_Data" by value',
      },
      {
        name: "SDL_ParamFnPtr",
        reason: 'param "cb" is "void" by value',
      },
      {
        name: "SDL_MODE_MISSING",
        reason: "enum constant references an unknown symbol",
      },
    ]);
  });

  it("marks functions unsafe when classifyPointerTs returns null", async () => {
    const origClassifyPointerTs = realPointers.classifyPointerTs;
    await mock.module("./pointers.ts", () => ({
      ...realPointers,
      classifyPointerTs: () => null,
    }));
    try {
      const modPath = "./tables.ts?mock-ptr=1";
      const mod = (await import(modPath)) as typeof import("./tables.ts");
      const header: CHeaderDecl = {
        kind: DeclarationKind.HEADER,
        filename: "test.h",
        declarations: [
          fn("SDL_RetNullPtr", ctype({ name: "void", pointerDepth: 1 })),
          fn("SDL_ParamNullPtr", ctype({ name: "void" }), [
            { name: "p", type: ctype({ name: "void", pointerDepth: 1 }) },
          ]),
        ],
      };
      const tables = mod.buildFfiTables(header, { namePrefixes: ["SDL_"] });
      expect(tables.functions).toEqual([]);
      expect(tables.unsafe).toEqual([
        { name: "SDL_RetNullPtr", reason: "returns a function pointer" },
        { name: "SDL_ParamNullPtr", reason: 'param "p" is a function pointer' },
      ]);
    } finally {
      await mock.module("./pointers.ts", () => ({
        ...realPointers,
        classifyPointerTs: origClassifyPointerTs,
      }));
    }
  });
});
