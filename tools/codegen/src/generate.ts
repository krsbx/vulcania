/**
 * The codegen pipeline for one target:
 *   clang AST dump → parse → FFI tables → generated files
 *
 * `generateTarget(spec, true)` is the CI byte-stability check;
 * `generateTarget(spec, false)` writes the files.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { dumpAst } from "./ast-dump.ts";
import { ClangNodeParser } from "./clang/parser.ts";
import { scanNumericDefines } from "./defines.ts";
import {
  generateDefs,
  generateFfiConstants,
  generateFunctions,
  generateTypes,
  summarizeUnsafe,
} from "./gen/index.ts";
import { generateCoreKeycodes } from "./gen/keycodes.ts";
import { buildFfiTables, pascalCase } from "./model/index.ts";
import { includeDirs, targetIncludeDir, type TargetSpec } from "./targets.ts";

const bindingsSrcDir = join(
  import.meta.dir,
  "../../..",
  "packages/bindings/src"
);
const coreSrcDir = join(import.meta.dir, "../../..", "packages/core/src");

export interface GenerateTargetOptions {
  /** Override the header file path (defaults to `targetIncludeDir(spec)/spec.headerRel`). */
  headerPath?: string;
  /** Override `-I` directories passed to clang (defaults to all SDL `TARGETS`). */
  includeDirs?: string[];
  /** Override output directory (defaults to `packages/bindings/src/libraries/<name>/generated`). */
  outDir?: string;
}

export async function generateTarget(
  spec: TargetSpec,
  check: boolean,
  options?: GenerateTargetOptions
): Promise<void> {
  const base = targetIncludeDir(spec);
  const headerPath = options?.headerPath ?? join(base, spec.headerRel);
  console.log(`codegen[${spec.name}]: dumping ${headerPath} …`);

  const ast = dumpAst(headerPath, options?.includeDirs ?? includeDirs());
  // No parser-level name filter: non-prefixed typedefs (Sint32, Uint16, …)
  // must reach the alias resolver; the model filters by prefix instead.
  const header = await new ClangNodeParser(ast).parse();
  const tables = buildFfiTables(header, { namePrefixes: spec.prefixes });

  const { defines, skipped } = spec.definesSubdir
    ? scanNumericDefines(base, spec.definesSubdir, spec.prefixes)
    : { defines: [], skipped: 0 };

  const outDir =
    options?.outDir ?? join(bindingsSrcDir, "libraries", spec.name, "generated");
  const constants = generateFfiConstants(
    tables,
    spec.origin,
    defines,
    `${pascalCase(spec.name)}Defines`
  );
  const defs = generateDefs(tables, spec.origin, `${spec.name}Defs`);
  const types = generateTypes(tables, pascalCase(spec.name), spec.prefixes);
  const functions = generateFunctions(tables, pascalCase(spec.name));

  const outputs: [string, string][] = [
    [join(outDir, "constants.ts"), constants],
    [join(outDir, "defs.ts"), defs],
    [join(outDir, "types.ts"), types],
    [join(outDir, "functions.ts"), functions],
  ];

  // The toolkit-facing KeyCode table is pure data derived from the same
  // SDL_keycode.h defines — emitted into @vulcania/core (a pure layer, so
  // it cannot import @vulcania/bindings to read them).
  if (spec.name === "sdl") {
    outputs.push([
      join(coreSrcDir, "generated/keycodes.ts"),
      generateCoreKeycodes(defines),
    ]);
  }

  if (check) {
    for (const [path, content] of outputs) {
      const current = await Bun.file(path)
        .text()
        .catch(() => null);
      if (current !== content) {
        console.error(
          `codegen[${spec.name}]: ${path} is out of date — run \`bun run codegen:all\``
        );
        process.exit(1);
      }
    }
    console.log(`codegen[${spec.name}]: up to date`);
    return;
  }

  mkdirSync(outDir, { recursive: true });
  for (const [path, content] of outputs) {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
  }

  console.log(
    `codegen[${spec.name}]: ${tables.functions.length} functions, ${tables.enums.length} enums, ${defines.length} defines` +
      (skipped > 0 ? ` (${skipped} non-numeric defines skipped)` : "") +
      summarizeUnsafe(tables)
  );
}
