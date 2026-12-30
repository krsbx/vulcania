import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { registerBackendHandlers } from "./ast/builder.ts";
import type { ShaderModuleAST } from "./ast/nodes.ts";
import { computeSDL3Layout } from "./backends/backend.ts";
import { MSLBackend } from "./backends/msl/emit.ts";
import { SpirvBackend } from "./backends/spirv/emit.ts";
import type { GeneratedShader, SaveOptions, ShaderFormat } from "./types.ts";

const spirvBackend = new SpirvBackend();
const mslBackend = new MSLBackend();

export function defaultShaderFormat(): ShaderFormat {
  const proc = (globalThis as unknown as { process?: { platform?: string } }).process;
  return proc?.platform === "darwin" ? "msl" : "spirv";
}

export function generateShader(
  ast: ShaderModuleAST,
  format: ShaderFormat = defaultShaderFormat()
): GeneratedShader {
  const layout = computeSDL3Layout(ast);
  if (format === "spirv") {
    return spirvBackend.emit(ast, layout);
  }
  if (format === "msl") {
    return mslBackend.emit(ast, layout);
  }
  throw new Error(`Unsupported shader format: ${String(format)}`);
}

export async function saveShader(
  ast: ShaderModuleAST,
  path: string,
  format: ShaderFormat = defaultShaderFormat(),
  options?: SaveOptions
): Promise<GeneratedShader> {
  const generated = generateShader(ast, format);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, generated.code);

  if (options?.writeMetadata) {
    const meta = {
      format: generated.format,
      stage: generated.stage,
      entrypoint: generated.entrypoint,
      sdl3: generated.sdl3,
    };
    await writeFile(`${path}.meta.json`, JSON.stringify(meta, null, 2), "utf8");
  }

  return generated;
}

registerBackendHandlers(generateShader, saveShader);
