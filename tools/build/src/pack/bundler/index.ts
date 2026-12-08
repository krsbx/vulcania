import { rm } from "node:fs/promises";
import { dirname, extname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build as tsdown } from "tsdown";
import {
  appMetadataId,
  appMetadataPlugin,
  type BundleAppMetadata,
  createRequirePlugin,
  lazyLoadFfiPlugin,
  virtualEntryPlugin,
  workersPlugin,
} from "../../plugins/index.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Same extension as this file: `.ts` from source, `.js` / `.cjs` from the
// published dist. A hardcoded "./inject.ts" isn't rewritten by the build.
const injectPath = resolve(__dirname, `./inject${extname(__filename)}`);

const entryId = "vulcania-entry";

export async function bundle(
  entryPoint: string,
  outputDir: string,
  metadata?: BundleAppMetadata
): Promise<void> {
  // Import order is execution order: metadata env first, then library
  // paths, then the app itself.
  const imports = [injectPath, resolve(entryPoint)];

  if (metadata) imports.unshift(appMetadataId);

  const collectedWorkers = new Map<string, string>();

  await tsdown({
    deps: { neverBundle: ["bun"] },
    entry: { bundle: entryId },
    plugins: [
      virtualEntryPlugin(entryId, imports),
      ...(metadata ? [appMetadataPlugin(metadata)] : []),
      lazyLoadFfiPlugin,
      createRequirePlugin,
      workersPlugin(collectedWorkers),
    ],
    outDir: outputDir,
    outExtensions: () => ({ js: ".js" }),
    clean: false,
    dts: false,
    hash: false,
    format: "esm",
    platform: "node",
    target: ["node26"],
    sourcemap: false,
    minify: true,
    treeshake: true,
    outputOptions: {
      codeSplitting: false,
    },
  });

  if (collectedWorkers.size > 0) {
    const workersOutDir = resolve(outputDir, "workers");
    await rm(workersOutDir, { recursive: true, force: true });

    // Bundle each worker separately so codeSplitting: false produces one
    // self-contained file per worker without shared chunks.
    await Promise.all(
      [...collectedWorkers].map(([entryPath, outName]) =>
        tsdown({
          deps: { neverBundle: ["bun"] },
          entry: { [outName.replace(/\.js$/, "")]: entryPath },
          plugins: [lazyLoadFfiPlugin, createRequirePlugin],
          outDir: workersOutDir,
          outExtensions: () => ({ js: ".js" }),
          clean: false,
          dts: false,
          hash: false,
          format: "esm",
          platform: "node",
          target: ["node26"],
          sourcemap: false,
          minify: true,
          treeshake: true,
          outputOptions: {
            codeSplitting: false,
          },
        })
      )
    );
  }
}
