import { describe, expect, it } from "bun:test";
import type { CTypeDecl } from "../clang/types.ts";
import { classifyFfiType, scalarTs } from "./kinds.ts";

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

describe("classifyFfiType", () => {
  it("resolves typedef alias chains and accumulates pointerDepth/isConst/isFunctionPointer", () => {
    const aliases = new Map<string, CTypeDecl>([
      ["Uint8", ctype({ name: "unsigned char" })],
      ["CharPtr", ctype({ name: "char", pointerDepth: 1, isConst: true })],
      ["FnAlias", ctype({ name: "void", isFunctionPointer: true })],
    ]);
    const enums = new Set<string>(["SDL_Mode"]);

    expect(classifyFfiType(ctype({ name: "Uint8" }), aliases, enums)).toBe("u8");
    expect(
      classifyFfiType(
        ctype({ name: "Uint8", pointerDepth: 1, isConst: true }),
        aliases,
        enums
      )
    ).toBe("pointer");
    expect(classifyFfiType(ctype({ name: "CharPtr" }), aliases, enums)).toBe(
      "string"
    );
    expect(classifyFfiType(ctype({ name: "FnAlias" }), aliases, enums)).toBeNull();
  });

  it("classifies enums, primitives, structs-by-value, strings, and pointers", () => {
    const aliases = new Map<string, CTypeDecl>();
    const enums = new Set<string>(["SDL_Mode"]);

    expect(classifyFfiType(ctype({ name: "SDL_Mode" }), aliases, enums)).toBe(
      "i32"
    );
    expect(classifyFfiType(ctype({ name: "SDL_Rect" }), aliases, enums)).toBeNull();
    expect(
      classifyFfiType(
        ctype({ name: "char", pointerDepth: 1, isConst: false }),
        aliases,
        enums
      )
    ).toBe("pointer");
    expect(
      classifyFfiType(
        ctype({ name: "char", pointerDepth: 1, isConst: true }),
        aliases,
        enums
      )
    ).toBe("string");
  });
});

describe("scalarTs", () => {
  it("maps every scalar FfiType in param and return positions", () => {
    expect(scalarTs("void", "return")).toBe("void");
    expect(scalarTs("void", "param")).toBe("never");
    expect(scalarTs("bool", "param")).toBe("boolean");
    expect(scalarTs("i64", "param")).toBe("number | bigint");
    expect(scalarTs("i64", "return")).toBe("bigint");
    expect(scalarTs("u64", "param")).toBe("number | bigint");
    expect(scalarTs("u64", "return")).toBe("bigint");
    expect(scalarTs("i8", "param")).toBe("number");
    expect(scalarTs("u8", "param")).toBe("number");
    expect(scalarTs("i16", "param")).toBe("number");
    expect(scalarTs("u16", "param")).toBe("number");
    expect(scalarTs("i32", "param")).toBe("number");
    expect(scalarTs("u32", "param")).toBe("number");
    expect(scalarTs("f32", "param")).toBe("number");
    expect(scalarTs("f64", "param")).toBe("number");
    expect(scalarTs("string", "param")).toBe("string | null");
    expect(scalarTs("string", "return")).toBe("string");
  });

  it("throws when passed pointer kind", () => {
    expect(() => scalarTs("pointer", "param")).toThrow(
      "pointer kinds must go through classifyPointerTs"
    );
  });
});
