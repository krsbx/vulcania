import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { NtExecutable, NtExecutableResource } from "resedit";
import { Platform } from "../../enums.ts";
import { resolveOutputPath } from "../../resolver.ts";
import { runtime } from "../../runtime.ts";
import { copyLibraries, packFactories } from "../shared.ts";
import type { WindowsPackOptions } from "../types.ts";
import { patchIcon } from "./icons.ts";
import { patchExe } from "./metadata.ts";

/** PE optional header subsystem values */
const Subsystem = {
  /** GUI app — no console window is created */
  WindowsGui: 2,
  /** Console app — a console window opens on launch */
  WindowsCui: 3,
} as const;

export async function pack(options: WindowsPackOptions): Promise<void> {
  // `node --build-sea` embeds the app into the *running* node binary, so it
  // can only produce a Windows .exe when run on Windows. Bun cross-compiles
  // via `--target` (see sea/bun.ts).
  if (runtime === "node" && process.platform !== "win32") {
    throw new Error(
      "Packing for Windows with Node must run on Windows (node --build-sea cannot cross-compile). Run on a Windows host or use Bun."
    );
  }

  await packFactories(options, async (seaOptions) => {
    // Exe output path
    const output = resolveOutputPath(seaOptions);

    const data = await readFile(output);
    const exe = NtExecutable.from(data, { ignoreCert: true });
    const res = NtExecutableResource.from(exe);

    // Hide the console window unless explicitly requested
    exe.newHeader.optionalHeader.subsystem = options.console
      ? Subsystem.WindowsCui
      : Subsystem.WindowsGui;

    // Patch metadata
    await patchExe({ ...options, resource: res });

    // Replace icons
    await patchIcon({ icon: options.icon, resource: res });

    res.outputResource(exe);

    // Write new patched .exe file
    await writeFile(output, Buffer.from(exe.generate()));

    // Ship native libraries in the lib folder beside the .exe
    if (options.libraryDir) {
      await copyLibraries({
        libraryDir: options.libraryDir,
        platform: Platform.Windows,
        outputDir: path.dirname(output),
      });
    }
  });
}
