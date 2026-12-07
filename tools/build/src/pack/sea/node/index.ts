import { resolveNodeBinary } from "@tsdown/exe";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  resolveSeaOutputPath,
  resolveTargetArchitecture,
} from "../../resolver.ts";
import type { SeaOptions } from "../../types.ts";
import { resolveNodeSeaPlatform } from "../resolver.ts";
import { preferWindowsTar } from "./path.ts";
import { buildSea } from "./sea.ts";
import { stripNodeBinary } from "./strip.ts";

/**
 * Builds a Node.js single executable from the already-bundled file:
 * 1. @tsdown/exe downloads (checksum-verified) and caches the official Node
 *    binary for the target, so this cross-compiles from any host
 * 2. a copy is stripped of its symbols (`stripNodeBinary`)
 * 3. `node --build-sea` injects the bundle into it (`buildSea`)
 */
export async function sea(options: SeaOptions): Promise<void> {
  const platform = resolveNodeSeaPlatform(options.platform);
  const tmp = await mkdtemp(join(tmpdir(), "vulcania-sea-"));

  try {
    const restorePath = preferWindowsTar();

    const node = await resolveNodeBinary(
      {
        platform,
        arch: resolveTargetArchitecture(options.platform, options.architecture),
        // Embed the same Node the user builds (and tests) with
        nodeVersion: process.versions.node,
      },
      {}
    ).finally(restorePath);

    await buildSea({
      bundlePath: options.bundlePath,
      output: resolveSeaOutputPath(options),
      executable: await stripNodeBinary(node, platform, tmp),
      platform,
      dir: tmp,
    });
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
}
