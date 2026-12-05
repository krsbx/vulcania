import type { ExePlatform } from "@tsdown/exe";
import { chmod, copyFile } from "node:fs/promises";
import path from "node:path";
import { execFileAsync } from "../../runtime.ts";

/**
 * Returns a stripped copy of the Node binary in `dir`, or `source` itself
 * when there's nothing to strip or no tool to do it.
 *
 * Official macOS and Linux builds ship their symbol tables (Node 26.14:
 * macOS arm64 145.9 → 108 MB, Linux x64 152 → 119 MB); Windows keeps them
 * in separate .pdb files. This must run BEFORE the app is injected: on
 * Linux, stripping afterwards drops the `.note.node.sea` section and leaves
 * plain Node that silently runs nothing.
 */
export async function stripNodeBinary(
  source: string,
  platform: ExePlatform,
  dir: string
): Promise<string> {
  if (platform === "win") return source;

  // Never strip the cached binary in place: tsdown's cache is shared
  const copy = path.join(dir, "node");

  await copyFile(source, copy);
  await chmod(copy, 0o755);

  try {
    if (platform === "darwin") {
      if (process.platform !== "darwin") {
        throw new Error("stripping a macOS binary needs a macOS host");
      }

      // Stripping invalidates the signature; the SEA is re-signed after
      await execFileAsync("codesign", ["--remove-signature", copy]);
      // -x keeps global symbols (the export trie) and drops local ones
      await execFileAsync("strip", ["-x", copy]);
    } else {
      // Apple's strip can't read ELF, so non-Linux hosts need llvm-strip
      const tool = process.platform === "linux" ? "strip" : "llvm-strip";

      await execFileAsync(tool, ["--strip-unneeded", copy]);
    }

    return copy;
  } catch (error) {
    console.warn(
      `[WARNING] Couldn't strip the Node binary (${error instanceof Error ? error.message : error}); ` +
        "the executable keeps its symbols, about 35 MB larger."
    );

    return source;
  }
}
