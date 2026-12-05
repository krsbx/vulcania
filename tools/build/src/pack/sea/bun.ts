import path from "node:path";
import { Platform } from "../enums.ts";
import { resolveOutputPath } from "../resolver.ts";
import { execa } from "../runtime.ts";
import type { SeaOptions } from "../types.ts";

export async function sea(options: SeaOptions): Promise<void> {
  const bundleDir = path.dirname(options.bundlePath);
  const output = resolveOutputPath(options);

  // Without --target, bun compiles for the host. Cross-compile when the
  // requested platform differs from the one we're running on.
  const target =
    options.platform === Platform.Windows && process.platform !== "win32"
      ? " --target=bun-windows-x64"
      : "";

  await execa(
    `bun build ${options.bundlePath} --compile${target} --outfile ${output}`,
    {
      cwd: bundleDir,
    }
  );
}
