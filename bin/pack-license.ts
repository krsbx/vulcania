import { copyFileSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const rootLicense = join(repoRoot, "LICENSE");
const targetLicense = join(process.cwd(), "LICENSE");

if (resolve(targetLicense) === resolve(rootLicense)) {
  console.error("pack-license must be run from a workspace package directory.");
  process.exit(1);
}

const action = process.argv[2];

if (action === "copy") {
  copyFileSync(rootLicense, targetLicense);
} else if (action === "clean") {
  rmSync(targetLicense, { force: true });
} else {
  console.error(`Usage: bun run bin/pack-license.ts <copy|clean>`);
  process.exit(1);
}
