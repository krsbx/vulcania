import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "bun:test";
import { ClangNodeParser } from "./parser.ts";
import { CDeclarationKind, type ClangNode, DeclarationKind } from "./types.ts";

function makeNode(overrides: Partial<ClangNode> = {}): ClangNode {
  return {
    kind: CDeclarationKind.FUNCTION_DECL,
    name: "SDL_Fn",
    loc: {
      offset: 0,
      line: 10,
      col: 1,
      tokLen: 1,
      file: "SDL.h",
      includedFrom: null,
      spellingLoc: null,
      expansionLoc: null,
    },
    range: null,
    type: { desugaredQualType: null, qualType: "void (void)" },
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

describe("ClangNodeParser", () => {
  const dir = mkdtempSync(join(tmpdir(), "vulcania-parser-test-"));

  afterAll(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it("parses JSON object input, filters skipped nodes, and dispatches all kinds", async () => {
    const ast = {
      inner: [
        makeNode({ isImplicit: true }),
        makeNode({ loc: null }),
        makeNode({ inline: true }),
        makeNode({ storageClass: "static" }),
        makeNode({ kind: "StaticAssertDecl" }),
        makeNode({ kind: CDeclarationKind.FUNCTION_DECL, name: "SDL_Init" }),
        makeNode({
          kind: CDeclarationKind.TYPEDEF_DECL,
          name: "Sint32",
          type: { desugaredQualType: null, qualType: "int" },
        }),
        makeNode({
          kind: CDeclarationKind.RECORD_DECL,
          name: "SDL_Rect",
          tagUsed: "struct",
        }),
        makeNode({
          kind: CDeclarationKind.ENUM_DECL,
          name: "SDL_Mode",
        }),
        makeNode({
          kind: CDeclarationKind.VAR_DECL,
          name: "SDL_Global",
          type: { desugaredQualType: null, qualType: "int" },
        }),
      ],
    };

    const result = await new ClangNodeParser(ast).parse();
    expect(result.filename).toBe("");
    expect(result.kind).toBe(DeclarationKind.HEADER);
    expect(result.declarations.map((d) => d.kind)).toEqual([
      DeclarationKind.FUNCTION,
      DeclarationKind.TYPEDEF,
      DeclarationKind.STRUCT,
      DeclarationKind.ENUM,
      DeclarationKind.VAR,
    ]);
  });

  it("handles null root gracefully", async () => {
    const result = await new ClangNodeParser(null).parse();
    expect(result.declarations).toEqual([]);
  });

  it("reads and parses AST JSON from a file path", async () => {
    const file = join(dir, "sample.ast.json");
    writeFileSync(
      file,
      JSON.stringify({
        inner: [makeNode({ name: "SDL_FromFile" })],
      })
    );
    const result = await new ClangNodeParser(file).parse();
    expect(result.filename).toBe("sample.ast.json");
    expect(result.declarations).toHaveLength(1);
  });
});
