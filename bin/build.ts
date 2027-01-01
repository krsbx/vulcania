import { $ } from "bun";

type PackagePath = `packages/${string & {}}` | `tools/${string & {}}`;

function logBuild(dir: string | string[]): void {
  const dirs = (Array.isArray(dir) ? dir : [dir]).map((dir) =>
    dir.replace("packages/", "").replace("tools/", "")
  );

  const dirCount = dirs.length;

  if (dirCount === 1) {
    console.log(`\x1b[33mBuilding packages/${dirs[0]}...\x1b[0m`);
    return;
  }

  console.log(`\x1b[33mBuilding packages/{${dirs.join(", ")}}...\x1b[0m`);
}

async function build(
  path: string,
  retryCount: number = 0,
  maxRetryCount: number = 3
): Promise<void> {
  try {
    await $`cd ${path} && bun run build`.quiet();
  } catch (err) {
    await Bun.sleep(1000);

    if (retryCount < maxRetryCount) {
      return build(path, retryCount + 1, maxRetryCount);
    }

    throw err;
  }
}

async function buildAll(
  dirs: PackagePath[],
  mode: "series" | "parallel",
  context: string
): Promise<void> {
  console.log(`\x1b[34mBuilding ${context}...\x1b[0m\n`);

  logBuild(dirs);

  if (mode === "series") {
    for (const dir of dirs) {
      await build(dir);
    }
  } else {
    await Promise.all(dirs.map((dir) => build(dir)));
  }

  console.log(
    `\x1b[32m\n${context[0]!.toUpperCase() + context.slice(1)} built.\x1b[0m\n`
  );
}

await buildAll(["tools/build"], "series", "tools");
await buildAll(
  ["packages/worker", "packages/layout", "packages/bindings"],
  "parallel",
  "tier 1"
);
await buildAll(
  [
    "packages/tessellation",
    "packages/animation",
    "packages/core",
    "packages/gpu",
    "packages/audio",
  ],
  "parallel",
  "tier 2"
);
await buildAll(
  [
    "packages/fonts",
    "packages/interactions",
    "packages/paint",
    "packages/image",
  ],
  "parallel",
  "tier 3"
);
await buildAll(
  [
    "packages/widgets",
    "packages/app",
    "packages/video",
    "tools/devtools",
    "tools/cli",
    "packages/vulcania",
  ],
  "series",
  "tier 4"
);
