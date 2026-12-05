import path from "node:path";
import { resolveOutputPath } from "../resolver.ts";
import { execa } from "../runtime.ts";
import type { SeaOptions } from "../types.ts";

export async function sea(options: SeaOptions): Promise<void> {
  const bundleDir = path.dirname(options.bundlePath);
  const output = resolveOutputPath(options);

  await execa(`bun build ${options.bundlePath} --compile --outfile ${output}`, {
    cwd: bundleDir,
  });
}
