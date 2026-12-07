import { resolveSeaOutputPath } from "../resolver.ts";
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
 * `compile.trim` isn't in bun-types yet (checked up to 1.4.5). It drops the
 * embedded `bun` CLI and other runtime code the compiler can prove unused,
 * roughly halving the executable: examples/hello on macOS arm64 goes from
 * 138.6 to 70.7 MB with Bun 1.4.6 (1.4.4 accepts it too, trimming less).
 * The JIT always stays, since bun:ffi requires it. Experimental upstream: a
 * wrongly removed API only fails at run time (`ERR_FEATURE_REMOVED`), so
 * launch the packed app to test it. https://bun.com/docs/compiler/size
 */
type CompileOptions = Bun.CompileBuildOptions & { trim?: boolean };

/**
 * Compiles the already-bundled file into a standalone Bun executable.
 * `compile.target` is always set: Bun accepts the host target too, and it
 * keeps the requested architecture even when building on the same platform.
 */
export async function sea(options: SeaOptions): Promise<void> {
  const target = resolveBunSeaTarget(options);

  const compile: CompileOptions = {
    target,
    outfile: resolveSeaOutputPath(options),
    trim: true,
    ...(options.windows && { windows: resolveBunWindows(options.windows) }),
  };

  // Throws an AggregateError with the build logs on failure (`throw: true`
  // is the default)
  await Bun.build({ entrypoints: [options.bundlePath], compile });
}
