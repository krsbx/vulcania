import { spawn } from "node:child_process";
import { rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { getTscBinary } from "./typescript.ts";

function run(command: string, args: string[], cwd: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd, stdio: "inherit" });

    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${command} ${args.join(" ")} exited with ${code}`));
    });
  });
}

/**
 * Emits declarations into `dist` alongside the JS output. Uses a throwaway
 * tsconfig next to the package's own so `types`, `extends`, and path settings
 * resolve exactly as they do for type checking.
 */
export async function build(
  source: string,
  outDir: string = "dist"
): Promise<void> {
  const out = resolve(source, outDir);
  const tsconfig = resolve(source, "tsconfig.types.tmp.json");

  await writeFile(
    tsconfig,
    JSON.stringify({
      extends: "./tsconfig.json",
      include: ["./src/**/*.ts"],
      exclude: ["./src/**/*.d.ts", "./src/**/*.test.ts"],
      compilerOptions: {
        noEmit: false,
        declaration: true,
        emitDeclarationOnly: true,
        rootDir: "./src",
        outDir: out,
      },
    })
  );

  try {
    // `process.execPath` is whichever runtime is running the build.
    await run(process.execPath, [getTscBinary(), "-p", tsconfig], source);
  } finally {
    await rm(tsconfig, { force: true });
  }
}
