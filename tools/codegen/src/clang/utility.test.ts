import { describe, expect, it } from "bun:test";
import { CDeclarationKind, type ClangNode } from "./types.ts";
import {
  extractDoc,
  extractNodeLocation,
  isFunctionPointerType,
  parseCTypeDeclFromString,
  parseFunctionPointerParams,
  parseParams,
  parseReturnTypeFromQualType,
  splitTopLevelCommas,
} from "./utility.ts";

function makeNode(overrides: Partial<ClangNode> = {}): ClangNode {
  return {
    kind: CDeclarationKind.PARM_VAL_DECL,
    name: null,
    loc: null,
    range: null,
    type: null,
    isImplicit: null,
    inline: null,
    variadic: null,
    storageClass: null,
    completeDefinition: null,
    tagUsed: null,
    isBitField: null,
    bitWidth: null,
    inner: null,
    text: null,
    value: null,
    ...overrides,
  };
}

describe("parseCTypeDeclFromString", () => {
  it("parses plain scalar type", () => {
    expect(parseCTypeDeclFromString("int")).toEqual({
      name: "int",
      isConst: false,
      pointerDepth: 0,
      arraySize: null,
      isFunctionPointer: null,
    });
  });

  it("parses const pointer with array suffix and tag keyword", () => {
    expect(parseCTypeDeclFromString("  const struct SDL_Rect **[4] ")).toEqual({
      name: "SDL_Rect",
      isConst: true,
      pointerDepth: 2,
      arraySize: 4,
      isFunctionPointer: null,
    });
  });

  it("strips enum and union tags", () => {
    expect(parseCTypeDeclFromString("enum SDL_PixelFormat").name).toBe(
      "SDL_PixelFormat"
    );
    expect(parseCTypeDeclFromString("union SDL_Event *")).toEqual({
      name: "SDL_Event",
      isConst: false,
      pointerDepth: 1,
      arraySize: null,
      isFunctionPointer: null,
    });
  });
});

describe("parseReturnTypeFromQualType", () => {
  it("handles type with no parens", () => {
    expect(parseReturnTypeFromQualType("const char *")).toEqual({
      name: "char",
      isConst: true,
      pointerDepth: 1,
      arraySize: null,
      isFunctionPointer: null,
    });
  });

  it("handles function signature with nested parens", () => {
    expect(
      parseReturnTypeFromQualType("SDL_Window *(const char *, int (*)(int))")
    ).toEqual({
      name: "SDL_Window",
      isConst: false,
      pointerDepth: 1,
      arraySize: null,
      isFunctionPointer: null,
    });
  });
});

describe("parseParams", () => {
  it("extracts ParmVarDecl entries preferring desugaredQualType and fallback arg names", () => {
    const params = parseParams([
      makeNode({ kind: CDeclarationKind.FULL_COMMENT }),
      makeNode({
        name: "title",
        type: { desugaredQualType: "const char *", qualType: "str_t" },
      }),
      makeNode({
        name: null,
        type: { desugaredQualType: null, qualType: "int" },
      }),
      makeNode({
        name: "untyped",
        type: null,
      }),
    ]);

    expect(params).toEqual([
      {
        name: "title",
        type: {
          name: "char",
          isConst: true,
          pointerDepth: 1,
          arraySize: null,
          isFunctionPointer: null,
        },
      },
      {
        name: "arg1",
        type: {
          name: "int",
          isConst: false,
          pointerDepth: 0,
          arraySize: null,
          isFunctionPointer: null,
        },
      },
      {
        name: "untyped",
        type: {
          name: "",
          isConst: false,
          pointerDepth: 0,
          arraySize: null,
          isFunctionPointer: null,
        },
      },
    ]);
  });
});

describe("splitTopLevelCommas", () => {
  it("splits only at paren depth 0 and skips empty tail", () => {
    expect(splitTopLevelCommas("int, void (*)(int, char), float, ")).toEqual([
      "int",
      " void (*)(int, char)",
      " float",
    ]);
  });
});

describe("extractDoc", () => {
  it("returns null when inner or comment or paragraphs are missing/empty", () => {
    expect(extractDoc(null)).toBeNull();
    expect(extractDoc([])).toBeNull();
    expect(
      extractDoc([makeNode({ kind: CDeclarationKind.FULL_COMMENT, inner: null })])
    ).toBeNull();
    expect(
      extractDoc([
        makeNode({
          kind: CDeclarationKind.FULL_COMMENT,
          inner: [
            makeNode({ kind: CDeclarationKind.TEXT_COMMENT, text: "ignored" }),
            makeNode({
              kind: CDeclarationKind.PARAGRAPH_COMMENT,
              inner: [
                makeNode({ kind: CDeclarationKind.TEXT_COMMENT, text: "   " }),
              ],
            }),
          ],
        }),
      ])
    ).toBeNull();
  });

  it("extracts joined text from the first non-empty paragraph", () => {
    const doc = extractDoc([
      makeNode({
        kind: CDeclarationKind.FULL_COMMENT,
        inner: [
          makeNode({
            kind: CDeclarationKind.PARAGRAPH_COMMENT,
            inner: [
              makeNode({ kind: CDeclarationKind.TEXT_COMMENT, text: "First " }),
              makeNode({
                kind: "Nested",
                inner: [
                  makeNode({
                    kind: CDeclarationKind.TEXT_COMMENT,
                    text: "sentence.",
                  }),
                ],
              }),
            ],
          }),
          makeNode({
            kind: CDeclarationKind.PARAGRAPH_COMMENT,
            inner: [
              makeNode({
                kind: CDeclarationKind.TEXT_COMMENT,
                text: "Second paragraph.",
              }),
            ],
          }),
        ],
      }),
    ]);

    expect(doc).toBe("First sentence.");
  });
});

describe("extractNodeLocation", () => {
  it("returns line/column or zeroes", () => {
    expect(extractNodeLocation(makeNode())).toEqual({ line: 0, column: 0 });
    expect(
      extractNodeLocation(
        makeNode({
          loc: {
            offset: 0,
            line: 12,
            col: 5,
            tokLen: 1,
            file: "a.h",
            includedFrom: null,
            spellingLoc: null,
            expansionLoc: null,
          },
        })
      )
    ).toEqual({ line: 12, column: 5 });
  });
});

describe("isFunctionPointerType", () => {
  it("detects unnamed and named function pointer signatures", () => {
    expect(isFunctionPointerType("void (*)(int)")).toBe(true);
    expect(isFunctionPointerType("int (*cb)(const char *)")).toBe(true);
    expect(isFunctionPointerType("const char *")).toBe(false);
  });
});

describe("parseFunctionPointerParams", () => {
  it("returns empty array when no parameter list matches", () => {
    expect(parseFunctionPointerParams("int")).toEqual([]);
  });

  it("parses parameters and skips void", () => {
    expect(parseFunctionPointerParams("void (*)(void)")).toEqual([]);
    expect(
      parseFunctionPointerParams("void (*)(int, void (*)(char, int))")
    ).toEqual([
      {
        name: "",
        type: {
          name: "int",
          isConst: false,
          pointerDepth: 0,
          arraySize: null,
          isFunctionPointer: null,
        },
      },
      {
        name: "",
        type: {
          name: "void (*)(char, int)",
          isConst: false,
          pointerDepth: 0,
          arraySize: null,
          isFunctionPointer: null,
        },
      },
    ]);
  });
});
