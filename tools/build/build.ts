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
  // Plain chunk names (`enums.js`, `host.js`). Safe here: every shared chunk
  // under `tools/shared/` has a unique basename. Packages with several
  // same-named chunks (e.g. bindings) should keep hashes, or rolldown numbers
  // them (`defs2.js`).
  hash: false,
});
