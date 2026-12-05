import { rm } from "node:fs/promises";
import path from "node:path";
import { bundle } from "../bundler/index.ts";
import type { Platform } from "../enums.ts";
import { sea } from "../sea/index.ts";
import type { SeaOptions } from "../types.ts";
import type { PackOptions } from "./types.ts";

export async function packFactories(
  options: PackOptions & { platform: Platform },
  fn: (options: SeaOptions) => void | Promise<void>
): Promise<void> {
  const bundlePath = path.resolve(options.outputDir, "bundle.js");

  // Bundle to SEA compatible files
  await bundle(options.entryPoint, options.outputDir);

  const seaOptions = {
    bundlePath: bundlePath,
    platform: options.platform,
    outputDir: options.outputDir,
    executableName: options.name,
  };

  // Pack it to SEA
  await sea(seaOptions);

  // Finishing touch for platform specific
  await fn(seaOptions);

  // Remove old bundle.js files
  await rm(bundlePath);
}
