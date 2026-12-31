import { describe, expect, it } from "bun:test";
import {
  type CEnumDecl,
  type CHeaderDecl,
  type CTypedefDecl,
  DeclarationKind,
} from "../clang/types.ts";
import { collectEnums } from "./enums.ts";

describe("collectEnums", () => {
  it("collects named and typedef-named anonymous enums and resolves/reports aliases", () => {
    const declarations: (CEnumDecl | CTypedefDecl)[] = [
      {
        kind: DeclarationKind.ENUM,
        name: "Other_Enum",
        constants: [{ name: "OTHER_A", value: 1, valueKnown: true }],
        isOpaque: false,
        loc: { line: 1, column: 1 },
        doc: null,
      },
      {
        kind: DeclarationKind.ENUM,
        name: "SDL_Empty",
        constants: [],
        isOpaque: false,
        loc: { line: 2, column: 1 },
        doc: null,
      },
      {
        kind: DeclarationKind.ENUM,
        name: "SDL_Mode",
        constants: [
          { name: "SDL_MODE_A", value: 10, valueKnown: true },
          { name: "SDL_MODE_A", value: 0, valueKnown: false },
          { name: "SDL_MODE_UNKNOWN", value: 0, valueKnown: false },
        ],
        isOpaque: false,
        loc: { line: 3, column: 1 },
        doc: null,
      },
      {
        kind: DeclarationKind.ENUM,
        name: "",
        constants: [{ name: "SDL_ANON_VAL", value: 7, valueKnown: true }],
        isOpaque: false,
        loc: { line: 4, column: 1 },
        doc: null,
      },
      {
        kind: DeclarationKind.TYPEDEF,
        name: "SDL_AnonFlags",
        underlyingType: {
          name: "SDL_AnonFlags",
          isConst: false,
          pointerDepth: 0,
          arraySize: null,
          isFunctionPointer: null,
        },
        tag: "enum",
        loc: { line: 5, column: 1 },
        doc: null,
      },
    ];
    const header: CHeaderDecl = {
      kind: DeclarationKind.HEADER,
      filename: "test.h",
      declarations,
    };

    const result = collectEnums(header, { namePrefixes: ["SDL_"] });
    expect(result.unresolved).toEqual(["SDL_MODE_UNKNOWN"]);
    expect(result.enums).toEqual([
      {
        cName: "SDL_Mode",
        tsName: "Mode",
        constants: [
          { name: "SDL_MODE_A", value: 10 },
          { name: "SDL_MODE_A", value: 10 },
        ],
      },
      {
        cName: "SDL_AnonFlags",
        tsName: "AnonFlags",
        constants: [{ name: "SDL_ANON_VAL", value: 7 }],
      },
    ]);
  });
});
