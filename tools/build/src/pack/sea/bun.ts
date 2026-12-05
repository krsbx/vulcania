import path from "node:path";
import { Architecture, Platform } from "../enums.ts";
import { resolveOutputPath } from "../resolver.ts";
import { execa } from "../runtime.ts";
import type { SeaOptions } from "../types.ts";

const BUN_PLATFORM: Record<Platform, string> = {
  [Platform.Windows]: "windows",
  [Platform.Linux]: "linux",
  [Platform.MacOS]: "darwin",
};

function resolveArch(architecture: SeaOptions["architecture"]): string {
  if (architecture === Architecture.ARM) return "arm64";
  if (architecture === Architecture.X64) return "x64";

  // Not specified: match the host so native builds stay native
  return process.arch === "arm64" ? "arm64" : "x64";
}

export async function sea(options: SeaOptions): Promise<void> {
  const bundleDir = path.dirname(options.bundlePath);
  const output = resolveOutputPath(options);

  // Always pass --target: bun accepts the host target too, and it keeps the
  // requested architecture even when building on the same platform.
  const target = `bun-${BUN_PLATFORM[options.platform]}-${resolveArch(options.architecture)}`;

  await execa(
    `bun build ${JSON.stringify(options.bundlePath)} --compile --target=${target} --outfile ${JSON.stringify(output)}`,
    {
      cwd: bundleDir,
    }
  );
}
