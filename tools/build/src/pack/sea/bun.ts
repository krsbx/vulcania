import { resolveOutputPath } from "../resolver.ts";
import type { SeaOptions, WindowsSeaMetadata } from "../types.ts";
import { resolveBunSeaTarget } from "./resolver.ts";

/**
 * Bun writes the .exe's icon and version info itself while compiling. It
 * keeps the app in a section after the resources, which resedit can't
 * rewrite, so the Windows packer doesn't patch Bun output afterwards.
 *
 * Bun can only set these on a Windows host (they use Windows APIs);
 * cross-compiling supports `hideConsole` alone.
 */
function resolveBunWindows(
  windows: WindowsSeaMetadata
): NonNullable<Bun.CompileBuildOptions["windows"]> {
  if (process.platform !== "win32") {
    console.warn(
      "[WARNING] Cross-compiling for Windows with Bun: only the console " +
        "setting is applied. Icon and version info need a Windows host " +
        "(or the Node backend)."
    );

    return { hideConsole: windows.hideConsole };
  }

  return {
    hideConsole: windows.hideConsole,
    icon: windows.icon,
    title: windows.title,
    publisher: windows.publisher,
    version: windows.version,
    description: windows.description,
    copyright: windows.copyright,
  };
}

/**
 * Compiles the already-bundled file into a standalone Bun executable.
 * `compile.target` is always set: Bun accepts the host target too, and it
 * keeps the requested architecture even when building on the same platform.
 */
export async function sea(options: SeaOptions): Promise<void> {
  const target = resolveBunSeaTarget(options);

  // Throws an AggregateError with the build logs on failure (`throw: true`
  // is the default)
  await Bun.build({
    entrypoints: [options.bundlePath],
    compile: {
      target,
      outfile: resolveOutputPath(options),
      ...(options.windows && { windows: resolveBunWindows(options.windows) }),
    },
  });
}
