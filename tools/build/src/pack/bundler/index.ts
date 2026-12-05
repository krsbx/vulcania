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

  await tsdown({
    deps: { neverBundle: ["bun"] },
    entry: { bundle: entryId },
    plugins: [
      virtualEntryPlugin(entryId, imports),
      ...(metadata ? [appMetadataPlugin(metadata)] : []),
      lazyLoadFfiPlugin,
      createRequirePlugin,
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
}
