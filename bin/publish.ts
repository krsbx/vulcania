import { $ } from "bun";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/**
 * Publishes all public @vulcania/* packages in topological order:
 *   1. `bun pm pack` builds the tarball (rewriting `workspace:*` references
 *      and running `prepack`/`postpack` LICENSE hooks).
 *   2. `npm publish <tarball>` uploads it using npm's native OIDC Trusted
 *      Publishing & `--provenance` support (which `bun publish` lacks).
 *
 * Flags:
 *   --dry-run     Pack and run `npm publish --dry-run` without uploading.
 *   --first       Local initial publish helper: checks `npm whoami`, skips
 *                 `changeset tag`, and prints npmjs.com Trusted Publisher
 *                 settings links for every published package.
 *   --provenance  Attach npm provenance (auto-enabled when CI=true).
 *   --no-tag      Skip `changeset tag` after publishing.
 *   --otp=<code>  Pass a 2FA one-time password to `npm publish`.
 *
 * Skips any package@version already present on the npm registry so retries
 * (e.g. if a 2FA prompt expires partway through) are idempotent.
 */
const packages: string[] = [
  "tools/build",
  "packages/worker",
  "packages/layout",
  "packages/tessellation",
  "packages/bindings",
  "packages/audio",
  "packages/gpu",
  "packages/image",
  "packages/fonts",
  "packages/core",
  "packages/animation",
  "packages/interactions",
  "packages/paint",
  "packages/widgets",
  "packages/app",
  "tools/devtools",
  "tools/cli",
  "packages/vulcania",
  "packages/video",
];

const argv = process.argv.slice(2);
const flags = new Set(argv);
const dryRun = flags.has("--dry-run");
const firstPublish = flags.has("--first");
const noTag = flags.has("--no-tag") || firstPublish;
const provenance =
  !firstPublish && (flags.has("--provenance") || Boolean(process.env.CI));
const otpArg = argv.find((a) => a.startsWith("--otp="));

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

function tarballFileName(name: string, version: string): string {
  return `${name.replace(/^@/, "").replace("/", "-")}-${version}.tgz`;
}

if (!dryRun && !process.env.CI) {
  const whoami = await $`npm whoami`.nothrow().quiet();
  if (whoami.exitCode !== 0) {
    console.error("Not logged in to npm. Run `npm login` first, then retry.");
    process.exit(1);
  }
  console.log(`Logged in to npm as: ${whoami.text().trim()}\n`);
}

const packDir = mkdtempSync(join(tmpdir(), "vulcania-publish-"));
const publishedNames: string[] = [];

try {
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
      `${dryRun ? "[dry-run] " : ""}Packing & publishing ${pkg.name}@${pkg.version}...`
    );

    await $`bun pm pack --destination ${packDir}`.cwd(dir).quiet();
    const tarball = join(packDir, tarballFileName(pkg.name, pkg.version));

    const publishArgs = [tarball, "--access", "public"];
    if (provenance) publishArgs.push("--provenance");
    if (dryRun) publishArgs.push("--dry-run");
    if (otpArg) publishArgs.push(otpArg);

    await $`npm publish ${publishArgs}`;
    rmSync(tarball, { force: true });
    publishedNames.push(pkg.name);
  }
} finally {
  rmSync(packDir, { recursive: true, force: true });
}

if (!dryRun && !noTag && publishedNames.length > 0) {
  await $`bunx changeset tag`;
}

console.log(
  `\nDone. ${publishedNames.length} package(s) ${dryRun ? "checked (dry-run)" : "published"}.`
);

if (firstPublish && !dryRun && publishedNames.length > 0) {
  console.log(
    "\nNext: add GitHub Actions as Trusted Publisher (owner: krsbx, repo: vulcania, workflow: release.yml):"
  );
  for (const name of publishedNames) {
    console.log(`  https://www.npmjs.com/package/${name}/access`);
  }
}
