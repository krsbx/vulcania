import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "./src/build/index.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

await build(__dirname, {
  buildEsm: true,
  buildCjs: true,
  // Inlines tools/shared/* into the declarations as well as the JS.
  bundleTypes: true,
  // Plain `enums.js` / `enums.d.ts` chunk names. Safe here: the only shared
  // chunk is tools/shared/enums. Packages with several same-named chunks
  // (e.g. bindings) should keep hashes, or rolldown numbers them (defs2.js).
  hash: false,
});
