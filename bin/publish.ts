import { $ } from "bun";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Publishes all public @vulcania/* packages in topological order using
 * `bun publish` (which rewrites `workspace:*` references to resolved semver,
 * unlike `npm publish` / `changeset publish`).
 *
 * Skips any package@version already present on the npm registry so retries
 * are idempotent.
 */
const packages: string[] = [
  "tools/build",
  "packages/layout",
  "packages/tessellation",
  "packages/bindings",
  "packages/audio",
  "packages/gpu",
  "packages/fonts",
  "packages/core",
  "packages/animation",
  "packages/interactions",
  "packages/paint",
  "packages/widgets",
  "packages/app",
  "tools/devtools",
  "tools/cli",
];

const args = new Set(process.argv.slice(2));
const dryRun = args.has("--dry-run");
const provenance = args.has("--provenance") || Boolean(process.env.CI);

async function isPublished(name: string, version: string): Promise<boolean> {
  try {
    const res = await fetch(
      `https://registry.npmjs.org/${encodeURIComponent(name)}/${encodeURIComponent(version)}`
    );
    return res.ok;
  } catch {
    return false;
  }
}

let publishedCount = 0;

for (const dir of packages) {
  const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) as {
    name: string;
    version: string;
    private?: boolean;
  };

  if (pkg.private) {
    continue;
  }

  if (!dryRun && (await isPublished(pkg.name, pkg.version))) {
    console.log(`Skipping ${pkg.name}@${pkg.version} (already published)`);
    continue;
  }

  console.log(
    `${dryRun ? "[dry-run] " : ""}Publishing ${pkg.name}@${pkg.version}...`
  );

  const publishArgs = ["--access", "public"];
  if (provenance) publishArgs.push("--provenance");
  if (dryRun) publishArgs.push("--dry-run");

  await $`bun publish ${publishArgs}`.cwd(dir);
  publishedCount++;
}

if (!dryRun && publishedCount > 0) {
  await $`bunx changeset tag`;
}

console.log(
  `\nDone. ${publishedCount} package(s) ${dryRun ? "checked (dry-run)" : "published"}.`
);
