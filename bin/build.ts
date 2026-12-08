import { $ } from "bun";

type PackagePath = `packages/${string & {}}` | (string & {});

const series: PackagePath[] = [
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
  "packages/vulcania",
];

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
): Promise<$.ShellPromise> {
  try {
    return $`cd ${path} && bun run build`.quiet();
  } catch (err) {
    await Bun.sleep(1000);

    if (retryCount < maxRetryCount) {
      return build(path, retryCount + 1, maxRetryCount);
    }

    throw err;
  }
}

async function buildAll(
  dirs: string[],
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
await buildAll(series, "series", "packages.series");
