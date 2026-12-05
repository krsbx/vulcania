import { rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { Platform } from "../enums.ts";
import { resolveOutputPath } from "../resolver.ts";
import { execa } from "../runtime.ts";
import type { SeaOptions } from "../types.ts";

export async function sea(options: SeaOptions): Promise<void> {
  const bundleDir = path.dirname(options.bundlePath);
  const output = resolveOutputPath(options);

  const config = {
    main: "bundle.js",
    // The bundle is ESM; without this the SEA runs it as CommonJS.
    mainFormat: "module",
    output: output,
  } as const;

  await writeFile(
    path.resolve(bundleDir, "sea-config.json"),
    JSON.stringify(config)
  );

  await execa(`node --build-sea sea-config.json`, {
    cwd: bundleDir,
  });

  // Injecting the SEA blob invalidates node's signature. macOS on Apple
  // Silicon SIGKILLs (exit 137) unsigned binaries, so ad-hoc sign it.
  if (options.platform === Platform.MacOS) {
    await execa(`codesign --sign - --force ${JSON.stringify(output)}`);
  }

  await rm(path.resolve(bundleDir, "sea-config.json"));
}
