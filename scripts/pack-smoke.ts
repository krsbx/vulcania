/**
 * Pack smoke test — packs an example for the host platform with the
 * published `@vulcania/build`, checks the package layout, and optionally
 * launches the packed binary. The runtime running this script is the SEA
 * backend under test.
 *
 *   bun run scripts/pack-smoke.ts [--run] [--entry examples/hello.ts]
 *   node scripts/pack-smoke.ts    [--run] [--entry examples/hello.ts]
 *
 * Expects `bun run build` and the native libraries in examples/ffi
 * (`bun run examples/download.ts`). On Linux CI, wrap with `xvfb-run` for --run.
 */
import { pack } from "@vulcania/build";
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, statSync } from "node:fs";
import { mkdir, mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** The parts of resedit's API the Windows checks use */
interface Resedit {
  NtExecutable: {
    from(
      data: Uint8Array,
      options: { ignoreCert: boolean }
    ): { newHeader: { optionalHeader: { subsystem: number } } };
  };
  NtExecutableResource: {
    from(exe: unknown): { entries: unknown[] };
  };
  Resource: {
    VersionInfo: {
      fromEntries(entries: unknown[]): Array<{
        getAllLanguagesForStringValues(): Array<{
          lang: number;
          codepage: number;
        }>;
        getStringValues(language: {
          lang: number;
          codepage: number;
        }): Record<string, string>;
      }>;
    };
    IconGroupEntry: { fromEntries(entries: unknown[]): unknown[] };
  };
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const flag = (name: string) => {
  const index = args.indexOf(name);
  return index === -1 ? undefined : args[index + 1];
};

const backend = typeof globalThis.Bun !== "undefined" ? "bun" : "node";
const platform =
  process.platform === "win32"
    ? "windows"
    : process.platform === "darwin"
      ? "macos"
      : "linux";
const entry = path.resolve(root, flag("--entry") ?? "examples/hello.ts");
const outputDir = path.resolve(root, "out/pack-smoke");
const name = "smoke";

// --- result reporting -------------------------------------------------------

let failed = false;

function check(label: string, ok: boolean, detail?: string): void {
  console.log(
    `${ok ? "✓" : "✗"} ${label}${!ok && detail ? `\n    ${detail}` : ""}`
  );
  failed ||= !ok;
}

function run(cmd: string, cmdArgs: string[], env?: NodeJS.ProcessEnv) {
  const result = spawnSync(cmd, cmdArgs, {
    encoding: "utf8",
    env: { ...process.env, ...env },
  });
  return {
    ok: result.status === 0,
    output:
      `${result.stdout ?? ""}${result.stderr ?? ""}${result.error ?? ""}`.trim(),
  };
}

// --- icon (examples/assets, one per platform format) ------------------------

const ICON_FILE = {
  macos: "icon.icns",
  windows: "icon.ico",
  linux: "icon.png",
};
const icon = path.resolve(root, "examples/assets", ICON_FILE[platform]);

// --- pack -------------------------------------------------------------------

console.log(`Pack smoke: ${platform} / ${backend} (${process.arch})`);
console.log(`Entry: ${path.relative(root, entry)}\n`);

await rm(outputDir, { recursive: true, force: true });
await mkdir(outputDir, { recursive: true });

const options = {
  platform,
  entryPoint: entry,
  outputDir,
  libraryDir: path.resolve(root, "examples/ffi"),
  name,
  displayName: "Vulcania Smoke",
  author: "Vulcania",
  description: "Pack smoke test",
  version: "0.1.0",
  bundleId: "dev.vulcania.smoke",
  icon,
} as const;

await pack(options as Parameters<typeof pack>[0]);

// pack() writes exactly one <name>-<platform>-<arch> folder
const packageName = (await readdir(outputDir)).find((file) =>
  file.startsWith(`${name}-`)
);

if (!packageName) {
  console.error("✗ No package folder produced");
  process.exit(1);
}

const packageDir = path.resolve(outputDir, packageName);
console.log(`Package: ${path.relative(root, packageDir)}\n`);

check(
  "No loose binary left in outputDir",
  !existsSync(path.resolve(outputDir, name)) &&
    !existsSync(path.resolve(outputDir, `${name}.exe`))
);

function checkLibraries(libDir: string): void {
  const files = existsSync(libDir) ? readdirSync(libDir) : [];
  check(
    `Libraries in ${path.relative(packageDir, libDir)}/ (${files.length} files)`,
    files.some((file) => /^(lib)?SDL3[._]/.test(file)),
    `found: ${files.join(", ") || "none"}`
  );
}

// --- per-platform checks ----------------------------------------------------

let binaryPath: string;

if (platform === "macos") {
  const appDir = path.resolve(packageDir, `${options.displayName}.app`);
  const contents = path.resolve(appDir, "Contents");
  binaryPath = path.resolve(contents, "MacOS", name);
  const plist = path.resolve(contents, "Info.plist");

  check("Contents/MacOS/<name> exists", existsSync(binaryPath));
  check("Info.plist exists", existsSync(plist));

  const lint = run("plutil", ["-lint", plist]);
  check("Info.plist is valid (plutil -lint)", lint.ok, lint.output);

  const executable = run("plutil", [
    "-extract",
    "CFBundleExecutable",
    "raw",
    plist,
  ]);
  check(
    "CFBundleExecutable matches the binary",
    executable.output === name,
    `CFBundleExecutable = ${executable.output}`
  );

  check(
    "Icon copied into Resources",
    existsSync(path.resolve(contents, "Resources", path.basename(options.icon)))
  );
  checkLibraries(path.resolve(contents, "Resources/lib"));

  const sign = run("codesign", ["--verify", "--deep", "--strict", appDir]);
  check("Bundle signature is valid (codesign --verify)", sign.ok, sign.output);
} else if (platform === "windows") {
  binaryPath = path.resolve(packageDir, `${name}.exe`);
  check("<name>.exe exists", existsSync(binaryPath));
  checkLibraries(path.resolve(packageDir, "lib"));

  // resedit is a dependency of @vulcania/build, not of the repo root, so it
  // is loaded from there and typed by hand (only what this check reads)
  const requireFromBuild = createRequire(
    path.resolve(root, "tools/build/package.json")
  );
  const { NtExecutable, NtExecutableResource, Resource } = requireFromBuild(
    "resedit"
  ) as Resedit;

  const exe = NtExecutable.from(await readFile(binaryPath), {
    ignoreCert: true,
  });
  const resource = NtExecutableResource.from(exe);
  const versionInfo = Resource.VersionInfo.fromEntries(resource.entries)[0];
  const language = versionInfo?.getAllLanguagesForStringValues()[0];
  const strings =
    versionInfo && language ? versionInfo.getStringValues(language) : {};

  check(
    "GUI subsystem (no console window)",
    exe.newHeader.optionalHeader.subsystem === 2,
    `subsystem = ${exe.newHeader.optionalHeader.subsystem}`
  );
  check(
    "ProductName patched",
    strings.ProductName === options.displayName,
    `ProductName = ${strings.ProductName}`
  );
  check(
    "OriginalFilename patched",
    strings.OriginalFilename === `${name}.exe`,
    `OriginalFilename = ${strings.OriginalFilename}`
  );
  check(
    "Icon group present",
    Resource.IconGroupEntry.fromEntries(resource.entries).length > 0
  );
} else {
  binaryPath = path.resolve(packageDir, name);
  const desktop = path.resolve(packageDir, `${options.bundleId}.desktop`);

  check("<name> exists", existsSync(binaryPath));
  check(
    "<name> is executable",
    existsSync(binaryPath) && (statSync(binaryPath).mode & 0o111) !== 0
  );
  check("<bundleId>.desktop exists", existsSync(desktop));
  check(
    "Icon copied",
    existsSync(path.resolve(packageDir, `${options.bundleId}.png`))
  );
  checkLibraries(path.resolve(packageDir, "lib"));

  const validate = run("desktop-file-validate", [desktop]);
  if (validate.output.includes("ENOENT")) {
    console.log("- desktop-file-validate not installed, skipped");
  } else {
    check(
      "Desktop entry is valid (desktop-file-validate)",
      validate.ok,
      validate.output
    );
  }

  // install.sh / uninstall.sh against a throwaway XDG_DATA_HOME
  const xdg = await mkdtemp(path.join(tmpdir(), "pack-smoke-xdg-"));
  const env = { XDG_DATA_HOME: xdg };

  const install = run("sh", [path.resolve(packageDir, "install.sh")], env);
  check("install.sh succeeds", install.ok, install.output);

  const installedDesktop = path.resolve(
    xdg,
    "applications",
    `${options.bundleId}.desktop`
  );
  const execLine = existsSync(installedDesktop)
    ? (await readFile(installedDesktop, "utf8"))
        .split("\n")
        .find((line) => line.startsWith("Exec="))
    : undefined;
  check(
    "Installed desktop entry points at the installed binary",
    execLine === `Exec="${path.resolve(xdg, name, name)}"`,
    `${execLine}`
  );
  check(
    "Icon installed into the icon theme",
    existsSync(
      path.resolve(xdg, "icons/hicolor/256x256/apps", `${options.bundleId}.png`)
    )
  );

  const uninstall = run("sh", [path.resolve(xdg, name, "uninstall.sh")], env);
  check("uninstall.sh succeeds", uninstall.ok, uninstall.output);
  check(
    "uninstall.sh removes everything",
    !existsSync(path.resolve(xdg, name)) && !existsSync(installedDesktop)
  );

  await rm(xdg, { recursive: true, force: true });
}

// --- launch -----------------------------------------------------------------

if (args.includes("--run")) {
  console.log("\nLaunching packed binary (--selftest)...");

  // spawnSync waits even for a GUI-subsystem .exe and captures its output,
  // unlike running it from PowerShell directly
  const launch = spawnSync(binaryPath, ["--selftest"], {
    encoding: "utf8",
    timeout: 120_000,
  });
  const output = `${launch.stdout ?? ""}${launch.stderr ?? ""}`.trim();
  if (output) console.log(output.replace(/^/gm, "    "));

  check(
    "Packed app exits cleanly",
    launch.status === 0,
    `status = ${launch.status}, signal = ${launch.signal}, error = ${launch.error?.message}`
  );
}

if (failed) {
  console.error("\nPack smoke failed.");
  process.exit(1);
}

console.log("\nPack smoke passed.");
