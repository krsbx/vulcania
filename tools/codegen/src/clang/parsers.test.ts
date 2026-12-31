import { describe, expect, it } from "bun:test";
import {
  parseEnumDecl,
  parseFunctionDecl,
  parseRecordDecl,
  parseTypedefDecl,
  parseVarDecl,
} from "./parsers.ts";
import {
  CDeclarationKind,
  type CDeclarationTag,
  type ClangNode,
  DeclarationKind,
} from "./types.ts";

function makeNode(overrides: Partial<ClangNode> = {}): ClangNode {
  return {
    kind: CDeclarationKind.FUNCTION_DECL,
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

describe("parseFunctionDecl", () => {
  it("returns null for nameless function decl", () => {
    expect(parseFunctionDecl(makeNode({ name: null }))).toBeNull();
  });

  it("parses function with desugaredQualType and fallback qualType/empty", () => {
    const fn = parseFunctionDecl(
      makeNode({
        name: "SDL_Foo",
        variadic: true,
        type: { desugaredQualType: "int (const char *)", qualType: "ignored" },
        inner: [
          makeNode({
            kind: CDeclarationKind.PARM_VAL_DECL,
            name: "s",
            type: { desugaredQualType: null, qualType: "const char *" },
          }),
        ],
      })
    );
    expect(fn).toEqual({
      kind: DeclarationKind.FUNCTION,
      name: "SDL_Foo",
      returnType: {
        name: "int",
        isConst: false,
        pointerDepth: 0,
        arraySize: null,
        isFunctionPointer: null,
      },
      params: [
        {
          name: "s",
          type: {
            name: "char",
            isConst: true,
            pointerDepth: 1,
            arraySize: null,
            isFunctionPointer: null,
          },
        },
      ],
      variadic: true,
      loc: { line: 0, column: 0 },
      doc: null,
    });

    const fallback = parseFunctionDecl(
      makeNode({ name: "SDL_Bar", type: null, inner: null })
    );
    expect(fallback?.returnType.name).toBe("");
    expect(fallback?.variadic).toBe(false);
    expect(fallback?.params).toEqual([]);
  });
});

describe("parseEnumDecl", () => {
  it("handles empty/opaque/anonymous enums and all value forms", () => {
    const empty = parseEnumDecl(
      makeNode({ kind: CDeclarationKind.ENUM_DECL, name: null, inner: null })
    );
    expect(empty).toEqual({
      kind: DeclarationKind.ENUM,
      name: "",
      constants: [],
      isOpaque: true,
      loc: { line: 0, column: 0 },
      doc: null,
    });

    const parsed = parseEnumDecl(
      makeNode({
        kind: CDeclarationKind.ENUM_DECL,
        name: "SDL_Test",
        completeDefinition: true,
        inner: [
          makeNode({ kind: CDeclarationKind.FULL_COMMENT }),
          makeNode({ kind: CDeclarationKind.ENUM_CONSTANT_DECL, name: null }),
          makeNode({
            kind: CDeclarationKind.ENUM_CONSTANT_DECL,
            name: "IMPLICIT_NO_INNER",
            inner: null,
          }),
          makeNode({
            kind: CDeclarationKind.ENUM_CONSTANT_DECL,
            name: "EXPLICIT_LIT",
            inner: [
              makeNode({ kind: CDeclarationKind.TEXT_COMMENT }),
              makeNode({ kind: CDeclarationKind.INTEGER_LITERAL, value: "5" }),
            ],
          }),
          makeNode({
            kind: CDeclarationKind.ENUM_CONSTANT_DECL,
            name: "EXPLICIT_LIT_DEFAULT",
            inner: [
              makeNode({ kind: CDeclarationKind.INTEGER_LITERAL, value: null }),
            ],
          }),
          makeNode({
            kind: CDeclarationKind.ENUM_CONSTANT_DECL,
            name: "IMPLICIT_AFTER_ZERO",
            inner: [makeNode({ kind: CDeclarationKind.TEXT_COMMENT })],
          }),
          makeNode({
            kind: CDeclarationKind.ENUM_CONSTANT_DECL,
            name: "NEGATED",
            inner: [
              makeNode({
                kind: CDeclarationKind.UNARY_OPERATOR,
                inner: [
                  makeNode({ kind: CDeclarationKind.TEXT_COMMENT }),
                  makeNode({
                    kind: CDeclarationKind.INTEGER_LITERAL,
                    value: "3",
                  }),
                ],
              }),
            ],
          }),
          makeNode({
            kind: CDeclarationKind.ENUM_CONSTANT_DECL,
            name: "NEGATED_EMPTY",
            inner: [
              makeNode({
                kind: CDeclarationKind.UNARY_OPERATOR,
                inner: [makeNode({ kind: CDeclarationKind.TEXT_COMMENT })],
              }),
            ],
          }),
          makeNode({
            kind: CDeclarationKind.ENUM_CONSTANT_DECL,
            name: "CONST_EXPR",
            inner: [
              makeNode({
                kind: "ConstantExpr",
                value: "42",
              }),
            ],
          }),
          makeNode({
            kind: CDeclarationKind.ENUM_CONSTANT_DECL,
            name: "WRAPPED_EMPTY",
            inner: [
              makeNode({
                kind: "ParenExpr",
                inner: [makeNode({ kind: CDeclarationKind.TEXT_COMMENT })],
              }),
            ],
          }),
          makeNode({
            kind: CDeclarationKind.ENUM_CONSTANT_DECL,
            name: "WRAPPED",
            inner: [
              makeNode({
                kind: "ParenExpr",
                inner: [
                  makeNode({ kind: CDeclarationKind.TEXT_COMMENT }),
                  makeNode({
                    kind: CDeclarationKind.INTEGER_LITERAL,
                    value: "9",
                  }),
                ],
              }),
            ],
          }),
          makeNode({
            kind: CDeclarationKind.ENUM_CONSTANT_DECL,
            name: "ALIAS",
            inner: [
              makeNode({
                kind: CDeclarationKind.DECL_REF_EXPR,
                name: "CONST_EXPR",
              }),
            ],
          }),
        ],
      })
    );

    expect(parsed.isOpaque).toBe(false);
    expect(parsed.constants).toEqual([
      { name: "IMPLICIT_NO_INNER", value: 0, valueKnown: true },
      { name: "EXPLICIT_LIT", value: 5, valueKnown: true },
      { name: "EXPLICIT_LIT_DEFAULT", value: 0, valueKnown: true },
      { name: "IMPLICIT_AFTER_ZERO", value: 1, valueKnown: true },
      { name: "NEGATED", value: -3, valueKnown: true },
      { name: "NEGATED_EMPTY", value: -2, valueKnown: true },
      { name: "CONST_EXPR", value: 42, valueKnown: true },
      { name: "WRAPPED_EMPTY", value: 43, valueKnown: true },
      { name: "WRAPPED", value: 9, valueKnown: true },
      { name: "ALIAS", value: 0, valueKnown: false },
    ]);
  });
});

describe("parseRecordDecl", () => {
  it("returns null for nameless record", () => {
    expect(
      parseRecordDecl(makeNode({ kind: CDeclarationKind.RECORD_DECL }))
    ).toBeNull();
  });

  it("parses structs, unions, opaque records, and bitfields", () => {
    const structDecl = parseRecordDecl(
      makeNode({
        kind: CDeclarationKind.RECORD_DECL,
        name: "SDL_Rect",
        tagUsed: "struct",
        completeDefinition: true,
        inner: [
          makeNode({ kind: CDeclarationKind.FULL_COMMENT }),
          makeNode({
            kind: CDeclarationKind.FIELD_DECL,
            name: "x",
            type: { desugaredQualType: "int", qualType: "Sint32" },
          }),
          makeNode({
            kind: CDeclarationKind.FIELD_DECL,
            name: "flags",
            isBitField: true,
            bitWidth: 4,
            type: { desugaredQualType: null, qualType: "unsigned int" },
          }),
          makeNode({
            kind: CDeclarationKind.FIELD_DECL,
            name: "pad",
            isBitField: true,
            bitWidth: null,
            type: null,
          }),
        ],
      })
    );
    expect(structDecl).toEqual({
      kind: DeclarationKind.STRUCT,
      name: "SDL_Rect",
      isOpaque: false,
      loc: { line: 0, column: 0 },
      doc: null,
      fields: [
        {
          name: "x",
          bitWidth: null,
          type: {
            name: "int",
            isConst: false,
            pointerDepth: 0,
            arraySize: null,
            isFunctionPointer: null,
          },
        },
        {
          name: "flags",
          bitWidth: 4,
          type: {
            name: "unsigned int",
            isConst: false,
            pointerDepth: 0,
            arraySize: null,
            isFunctionPointer: null,
          },
        },
        {
          name: "pad",
          bitWidth: 0,
          type: {
            name: "",
            isConst: false,
            pointerDepth: 0,
            arraySize: null,
            isFunctionPointer: null,
          },
        },
      ],
    });

    const unionDecl = parseRecordDecl(
      makeNode({
        kind: CDeclarationKind.RECORD_DECL,
        name: "SDL_Event",
        tagUsed: "union",
        completeDefinition: false,
        inner: null,
      })
    );
    expect(unionDecl?.kind).toBe(DeclarationKind.UNION);
    expect(unionDecl?.isOpaque).toBe(true);
    expect(unionDecl?.fields).toEqual([]);
  });
});

describe("parseTypedefDecl", () => {
  it("returns null for nameless typedef", () => {
    expect(
      parseTypedefDecl(makeNode({ kind: CDeclarationKind.TYPEDEF_DECL }))
    ).toBeNull();
  });

  it("parses function pointer typedef and handles missing return prefix", () => {
    expect(
      parseTypedefDecl(
        makeNode({
          kind: CDeclarationKind.TYPEDEF_DECL,
          name: "SDL_Callback",
          type: { desugaredQualType: null, qualType: "void (*)(int)" },
        })
      )
    ).toEqual({
      kind: DeclarationKind.FUNCTION_POINTER,
      name: "SDL_Callback",
      returnType: {
        name: "void",
        isConst: false,
        pointerDepth: 0,
        arraySize: null,
        isFunctionPointer: null,
      },
      params: [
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
      ],
      loc: { line: 0, column: 0 },
      doc: null,
    });

    expect(
      parseTypedefDecl(
        makeNode({
          kind: CDeclarationKind.TYPEDEF_DECL,
          name: "SDL_BadFnPtr",
          type: { desugaredQualType: null, qualType: "(*)(int)" },
        })
      )
    ).toBeNull();
  });

  it("parses tagged and untagged typedefs", () => {
    const tagOf = (
      decl: ReturnType<typeof parseTypedefDecl>
    ): CDeclarationTag | null => {
      if (decl?.kind !== DeclarationKind.TYPEDEF) {
        throw new Error(`Expected typedef decl, got ${decl?.kind ?? "null"}`);
      }
      return decl.tag;
    };

    expect(
      tagOf(
        parseTypedefDecl(
          makeNode({
            kind: CDeclarationKind.TYPEDEF_DECL,
            name: "SDL_Mode",
            type: {
              desugaredQualType: "enum SDL_Mode",
              qualType: "enum SDL_Mode",
            },
          })
        )
      )
    ).toBe("enum");

    expect(
      tagOf(
        parseTypedefDecl(
          makeNode({
            kind: CDeclarationKind.TYPEDEF_DECL,
            name: "SDL_Box",
            type: { desugaredQualType: null, qualType: "struct SDL_Box" },
          })
        )
      )
    ).toBe("struct");

    expect(
      tagOf(
        parseTypedefDecl(
          makeNode({
            kind: CDeclarationKind.TYPEDEF_DECL,
            name: "SDL_Any",
            type: { desugaredQualType: null, qualType: "union SDL_Any" },
          })
        )
      )
    ).toBe("union");

    expect(
      tagOf(
        parseTypedefDecl(
          makeNode({
            kind: CDeclarationKind.TYPEDEF_DECL,
            name: "Sint32",
            type: null,
          })
        )
      )
    ).toBeNull();
  });
});

describe("parseVarDecl", () => {
  it("returns null for nameless var decl", () => {
    expect(parseVarDecl(makeNode({ kind: CDeclarationKind.VAR_DECL }))).toBeNull();
  });

  it("parses var decl with desugaredQualType and missing type fallback", () => {
    expect(
      parseVarDecl(
        makeNode({
          kind: CDeclarationKind.VAR_DECL,
          name: "g_flag",
          type: { desugaredQualType: "int", qualType: "Sint32" },
        })
      )
    ).toEqual({
      kind: DeclarationKind.VAR,
      name: "g_flag",
      type: {
        name: "int",
        isConst: false,
        pointerDepth: 0,
        arraySize: null,
        isFunctionPointer: null,
      },
      loc: { line: 0, column: 0 },
      doc: null,
    });

    expect(
      parseVarDecl(
        makeNode({
          kind: CDeclarationKind.VAR_DECL,
          name: "g_empty",
          type: null,
        })
      )?.type.name
    ).toBe("");
  });
});
