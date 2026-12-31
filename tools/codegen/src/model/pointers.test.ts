import { describe, expect, it } from "bun:test";
import type { CTypeDecl } from "../clang/types.ts";
import { classifyPointerTs } from "./pointers.ts";

function ctype(overrides: Partial<CTypeDecl> = {}): CTypeDecl {
  return {
    name: "void",
    isConst: false,
    pointerDepth: 1,
    arraySize: null,
    isFunctionPointer: null,
    ...overrides,
  };
}

describe("classifyPointerTs", () => {
  it("resolves aliases, rejects function pointers, and classifies void/data/handles", () => {
    const aliases = new Map<string, CTypeDecl>([
      ["MyVoid", ctype({ name: "void" })],
      ["MyFn", ctype({ name: "void", isFunctionPointer: true })],
    ]);
    const enums = new Set<string>(["SDL_Mode"]);
    const completeRecords = new Set<string>([
      "MyDataStruct",
      "SDL_Texture",
      "SDL_Rect",
    ]);
    const returnedPointees = new Set<string>(["SDL_Texture", "SDL_Rect"]);
    const handles = new Set<string>();

    expect(
      classifyPointerTs(
        ctype({ name: "MyFn" }),
        aliases,
        enums,
        completeRecords,
        returnedPointees,
        handles
      )
    ).toBeNull();

    expect(
      classifyPointerTs(
        ctype({ name: "MyVoid" }),
        aliases,
        enums,
        completeRecords,
        returnedPointees,
        handles
      )
    ).toBe("AnyPointer | null");

    expect(
      classifyPointerTs(
        ctype({ name: "int" }),
        aliases,
        enums,
        completeRecords,
        returnedPointees,
        handles
      )
    ).toBe("ArrayBufferView | ArrayBuffer | null");

    expect(
      classifyPointerTs(
        ctype({ name: "SDL_Mode" }),
        aliases,
        enums,
        completeRecords,
        returnedPointees,
        handles
      )
    ).toBe("ArrayBufferView | ArrayBuffer | null");

    expect(
      classifyPointerTs(
        ctype({ name: "MyDataStruct" }),
        aliases,
        enums,
        completeRecords,
        returnedPointees,
        handles
      )
    ).toBe("ArrayBufferView | ArrayBuffer | null");

    // DATA_STRUCTS override keeps SDL_Rect buffer-typed even when returned
    expect(
      classifyPointerTs(
        ctype({ name: "SDL_Rect" }),
        aliases,
        enums,
        completeRecords,
        returnedPointees,
        handles
      )
    ).toBe("ArrayBufferView | ArrayBuffer | null");

    // Complete struct returned as pointer becomes branded handle
    expect(
      classifyPointerTs(
        ctype({ name: "SDL_Texture" }),
        aliases,
        enums,
        completeRecords,
        returnedPointees,
        handles
      )
    ).toBe("SDL_Texture | null");

    // va_list lowers to __va_list_tag* on Linux x86_64 vs char* on macOS arm64
    expect(
      classifyPointerTs(
        ctype({ name: "__va_list_tag" }),
        aliases,
        enums,
        completeRecords,
        returnedPointees,
        handles
      )
    ).toBe("ArrayBufferView | ArrayBuffer | null");

    // Incomplete struct becomes branded handle
    expect(
      classifyPointerTs(
        ctype({ name: "SDL_Window" }),
        aliases,
        enums,
        completeRecords,
        returnedPointees,
        handles
      )
    ).toBe("SDL_Window | null");

    expect([...handles]).toEqual(["SDL_Texture", "SDL_Window"]);
  });
});
