import type { ExePlatform } from "@tsdown/exe";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { execFileAsync } from "../../runtime.ts";

interface BuildSeaOptions {
  /** The already-bundled app (esm) */
  bundlePath: string;
  /** Where to write the executable */
  output: string;
  /** Node binary the app is injected into */
  executable: string;
  /** Target platform, to know whether to sign */
  platform: ExePlatform;
  /** Scratch folder for the SEA config */
  dir: string;
}

/**
 * Injects the bundle into `executable` with `node --build-sea`, run by the
 * current Node (it handles any target's binary, so this cross-compiles).
 * macOS output is ad-hoc signed when built on macOS.
 */
export async function buildSea(options: BuildSeaOptions): Promise<void> {
  const configPath = path.join(options.dir, "sea-config.json");
  const config = {
    // bundle.js is already bundled, transpiled and minified (esm)
    main: options.bundlePath,
    mainFormat: "module",
    output: options.output,
    executable: options.executable,
    disableExperimentalSEAWarning: true,
    // node:ffi prints an ExperimentalWarning on every launch.
    // Code cache / snapshot stay off (default): they only load on the
    // platform that built them, which breaks cross-compiled output.
    execArgv: ["--disable-warning=ExperimentalWarning"],
  };

  await writeFile(configPath, JSON.stringify(config));

  await execFileAsync(process.execPath, ["--build-sea", configPath]);

  // macOS refuses to run unsigned arm64 code; the packer signs the whole
  // .app later, this keeps the bare executable runnable too
  if (options.platform === "darwin" && process.platform === "darwin") {
    await execFileAsync("codesign", ["--sign", "-", options.output]);
  }
}
