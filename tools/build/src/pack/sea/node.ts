import { exec } from "node:child_process";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { Platform } from "../enums.ts";
import type { BackendOptions } from "./types.ts";

const execa = promisify(exec);

export async function sea(options: BackendOptions) {
  const bundleDir = path.dirname(options.bundlePath);
  let output = options.executableName;

  if (options.platform === Platform.Windows) {
    output += ".exe";
  }

  if (options.outputDir) {
    output = path.resolve(options.outputDir, output);
  }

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
}
