import { exec } from "node:child_process";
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

  await execa(`bun build ${options.bundlePath} --compile --outfile ${output}`, {
    cwd: bundleDir,
  });
}
