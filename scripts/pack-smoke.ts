/**
 * Pack smoke test — packs an example for the host platform with the
 * published `@vulcania/build`, checks the package layout and every metadata
 * field against the options passed to `pack()`, and optionally launches the
 * packed binaries. The runtime running this script is the SEA backend under
 * test.
 *
 *   bun run scripts/pack-smoke.ts [--run] [--entry examples/dashboard.ts]
 *   node scripts/pack-smoke.ts    [--run] [--entry examples/dashboard.ts]
 *
 * --run also packs scripts/fixtures/metadata-app.ts and checks that the
 * app metadata reaches SDL at runtime.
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
    IconGroupEntry: { fromEntries(entries: unknown[]): unknown[] };
  };
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const flag = (name: string): string | undefined => {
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
const entry = path.resolve(root, flag("--entry") ?? "examples/dashboard.ts");
const outputRoot = path.resolve(root, "out/pack-smoke");

const ICON_FILE = {
  macos: "icon.icns",
  windows: "icon.ico",
  linux: "icon.png",
};

/** Options shared by every pack; every field is checked after packing */
const metadata = {
  platform,
  libraryDir: path.resolve(root, "examples/ffi"),
  displayName: "Vulcania Smoke",
  author: "Vulcania",
  description: "Pack smoke test",
  version: "0.1.0",
  bundleId: "dev.vulcania.smoke",
  icon: path.resolve(root, "examples/assets", ICON_FILE[platform]),
  // macOS
  category: "public.app-category.developer-tools",
  // Linux
  categories: ["Development", "Utility"],
  genericName: "Smoke Test",
} as const;

// --- result reporting -------------------------------------------------------

let failed = false;

function check(label: string, ok: boolean, detail?: string): void {
  console.log(
    `${ok ? "✓" : "✗"} ${label}${!ok && detail ? `\n    ${detail}` : ""}`
  );
  failed ||= !ok;
}

/** Checks `actual === expected`, showing both on failure */
function expectEqual(label: string, actual: unknown, expected: unknown): void {
  check(
    label,
    actual === expected,
    `expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`
  );
}

interface RunResult {
  ok: boolean;
  stdout: string;
  output: string;
}

function run(
  cmd: string,
  cmdArgs: string[],
  env?: NodeJS.ProcessEnv
): RunResult {
  const result = spawnSync(cmd, cmdArgs, {
    encoding: "utf8",
    env: { ...process.env, ...env },
  });
  return {
    ok: result.status === 0,
    stdout: (result.stdout ?? "").trim(),
    output:
      `${result.stdout ?? ""}${result.stderr ?? ""}${result.error ?? ""}`.trim(),
  };
}

function section(title: string): void {
  console.log(`\n${title}`);
}

// --- pack -------------------------------------------------------------------

interface Packed {
  packageDir: string;
  binaryPath: string;
}

async function packApp(
  entryPoint: string,
  name: string,
  outputDir: string
): Promise<Packed> {
  await rm(outputDir, { recursive: true, force: true });
  await mkdir(outputDir, { recursive: true });

  await pack({ ...metadata, entryPoint, name, outputDir } as Parameters<
    typeof pack
  >[0]);

  // pack() writes exactly one <name>-<platform>-<arch> folder
  const packageName = (await readdir(outputDir)).find((file) =>
    file.startsWith(`${name}-`)
  );

  if (!packageName) {
    console.error(`✗ No package folder produced in ${outputDir}`);
    process.exit(1);
  }

  const packageDir = path.resolve(outputDir, packageName);
  const binaryPath =
    platform === "macos"
      ? path.resolve(
          packageDir,
          `${metadata.displayName}.app/Contents/MacOS`,
          name
        )
      : path.resolve(packageDir, platform === "windows" ? `${name}.exe` : name);

  return { packageDir, binaryPath };
}

function checkLibraries(packageDir: string, libDir: string): void {
  const files = existsSync(libDir) ? readdirSync(libDir) : [];
  check(
    `Libraries in ${path.relative(packageDir, libDir)}/ (${files.length} files)`,
    files.some((file) => /^(lib)?SDL3[._]/.test(file)),
    `found: ${files.join(", ") || "none"}`
  );
}

function checkCopyright(label: string, value: string): void {
  check(
    label,
    value.startsWith("Copyright ©") && value.endsWith(metadata.author),
    `got ${JSON.stringify(value)}`
  );
}

// --- macOS ------------------------------------------------------------------

function checkMac({ packageDir, binaryPath }: Packed, name: string): void {
  const appDir = path.resolve(packageDir, `${metadata.displayName}.app`);
  const contents = path.resolve(appDir, "Contents");
  const plist = path.resolve(contents, "Info.plist");

  section("Layout");
  check("Contents/MacOS/<name> exists", existsSync(binaryPath));
  check("Info.plist exists", existsSync(plist));
  check(
    "Icon copied into Resources",
    existsSync(
      path.resolve(contents, "Resources", path.basename(metadata.icon))
    )
  );
  checkLibraries(packageDir, path.resolve(contents, "Resources/lib"));

  section("Info.plist");
  const lint = run("plutil", ["-lint", plist]);
  check("Valid (plutil -lint)", lint.ok, lint.output);

  const value = (key: string): string =>
    run("plutil", ["-extract", key, "raw", plist]).stdout;

  const expected: Record<string, string> = {
    CFBundleExecutable: name,
    CFBundleIdentifier: metadata.bundleId,
    CFBundleName: metadata.displayName,
    CFBundleDisplayName: metadata.displayName,
    CFBundlePackageType: "APPL",
    CFBundleShortVersionString: metadata.version,
    CFBundleVersion: metadata.version,
    CFBundleIconFile: path.basename(metadata.icon),
    LSMinimumSystemVersion: "11.0",
    LSApplicationCategoryType: metadata.category,
    NSHighResolutionCapable: "true",
  };

  for (const [key, want] of Object.entries(expected)) {
    expectEqual(key, value(key), want);
  }

  checkCopyright(
    "NSHumanReadableCopyright names the author",
    value("NSHumanReadableCopyright")
  );

  section("Signature");
  const sign = run("codesign", ["--verify", "--deep", "--strict", appDir]);
  check("Bundle signature is valid (codesign --verify)", sign.ok, sign.output);
}

// --- Windows ----------------------------------------------------------------

async function checkWindows(
  { packageDir, binaryPath }: Packed,
  name: string
): Promise<void> {
  section("Layout");
  check("<name>.exe exists", existsSync(binaryPath));
  checkLibraries(packageDir, path.resolve(packageDir, "lib"));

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

  section("PE header / resources");
  expectEqual(
    "GUI subsystem (no console window)",
    exe.newHeader.optionalHeader.subsystem,
    2
  );

  // Bun keeps the app in a section after the resources, which resedit can't
  // parse; Bun sets the icon itself at compile time
  if (backend === "node") {
    const resource = NtExecutableResource.from(exe);
    check(
      "Icon group present",
      Resource.IconGroupEntry.fromEntries(resource.entries).length > 0
    );
  } else {
    console.log(
      "- Icon group: set by Bun at compile time (not readable with resedit)"
    );
  }

  // Read the version info the way Windows does (what Explorer shows in
  // Properties → Details), not with the library that wrote it
  section("Version info (as Windows reports it)");
  const fields = [
    "ProductName",
    "FileDescription",
    "CompanyName",
    "LegalCopyright",
    "FileVersion",
    "ProductVersion",
    "InternalName",
    "OriginalFilename",
    "FileMajorPart",
    "FileMinorPart",
    "FileBuildPart",
  ];
  const ps = run(
    "powershell",
    [
      "-NoProfile",
      "-NonInteractive",
      "-Command",
      "[Console]::OutputEncoding = [Text.Encoding]::UTF8; " +
        `(Get-Item -LiteralPath $env:SMOKE_EXE).VersionInfo | Select-Object ${fields.join(",")} | ConvertTo-Json`,
    ],
    { SMOKE_EXE: binaryPath }
  );

  if (!ps.ok) {
    check("Read VersionInfo with PowerShell", false, ps.output);
    return;
  }

  const info = JSON.parse(ps.stdout) as Record<string, string | number>;
  const [major, minor, build] = metadata.version.split(".").map(Number);

  expectEqual("ProductName", info.ProductName, metadata.displayName);
  // fileDescription → description → displayName
  expectEqual("FileDescription", info.FileDescription, metadata.description);
  // companyName → author
  expectEqual("CompanyName", info.CompanyName, metadata.author);
  // Bun writes the version string padded to four parts ("0.1.0.0")
  const versionString =
    backend === "bun" ? `${metadata.version}.0` : metadata.version;
  expectEqual("FileVersion", info.FileVersion, versionString);
  expectEqual("ProductVersion", info.ProductVersion, versionString);
  // Bun's compile.windows has no option for these two
  if (backend === "node") {
    expectEqual("InternalName", info.InternalName, name);
    expectEqual("OriginalFilename", info.OriginalFilename, `${name}.exe`);
  } else {
    console.log(
      `- InternalName / OriginalFilename: not settable with Bun ` +
        `(${JSON.stringify(info.InternalName)} / ${JSON.stringify(info.OriginalFilename)})`
    );
  }
  expectEqual("FileMajorPart", info.FileMajorPart, major);
  expectEqual("FileMinorPart", info.FileMinorPart, minor);
  expectEqual("FileBuildPart", info.FileBuildPart, build);
  checkCopyright(
    "LegalCopyright names the author",
    String(info.LegalCopyright ?? "")
  );
}

// --- Linux ------------------------------------------------------------------

/** Parses the [Desktop Entry] section into key → raw value */
function parseDesktop(text: string): Record<string, string> {
  const entries: Record<string, string> = {};
  let inEntry = false;

  for (const line of text.split("\n")) {
    if (line.startsWith("[")) {
      inEntry = line.trim() === "[Desktop Entry]";
    } else if (inEntry && line.includes("=")) {
      const index = line.indexOf("=");
      entries[line.slice(0, index)] = line.slice(index + 1);
    }
  }

  return entries;
}

async function checkLinux(
  { packageDir, binaryPath }: Packed,
  name: string
): Promise<void> {
  const desktop = path.resolve(packageDir, `${metadata.bundleId}.desktop`);

  section("Layout");
  check("<name> exists", existsSync(binaryPath));
  check(
    "<name> is executable",
    existsSync(binaryPath) && (statSync(binaryPath).mode & 0o111) !== 0
  );
  check("<bundleId>.desktop exists", existsSync(desktop));
  check(
    "Icon copied as <bundleId>.png",
    existsSync(path.resolve(packageDir, `${metadata.bundleId}.png`))
  );
  checkLibraries(packageDir, path.resolve(packageDir, "lib"));

  section("Desktop entry");
  const validate = run("desktop-file-validate", [desktop]);
  if (validate.output.includes("ENOENT")) {
    console.log("- desktop-file-validate not installed, skipped");
  } else {
    check("Valid (desktop-file-validate)", validate.ok, validate.output);
  }

  const entries = existsSync(desktop)
    ? parseDesktop(await readFile(desktop, "utf8"))
    : {};

  const expected: Record<string, string> = {
    Type: "Application",
    Name: metadata.displayName,
    GenericName: metadata.genericName,
    Comment: metadata.description,
    Icon: metadata.bundleId,
    Terminal: "false",
    Categories: `${metadata.categories.join(";")};`,
    StartupWMClass: metadata.bundleId,
  };

  for (const [key, want] of Object.entries(expected)) {
    expectEqual(key, entries[key], want);
  }

  const exec = entries.Exec ?? "";
  check(
    "Exec launches the binary next to the .desktop (%k)",
    exec.includes(`/${name}`) && exec.endsWith("%k"),
    `Exec=${exec}`
  );

  // install.sh / uninstall.sh against a throwaway XDG_DATA_HOME
  section("install.sh / uninstall.sh");
  const xdg = await mkdtemp(path.join(tmpdir(), "pack-smoke-xdg-"));
  const env = { XDG_DATA_HOME: xdg };

  const install = run("sh", [path.resolve(packageDir, "install.sh")], env);
  check("install.sh succeeds", install.ok, install.output);

  const installedDesktop = path.resolve(
    xdg,
    "applications",
    `${metadata.bundleId}.desktop`
  );
  const installed = existsSync(installedDesktop)
    ? parseDesktop(await readFile(installedDesktop, "utf8"))
    : {};

  expectEqual(
    "Installed Exec points at the installed binary",
    installed.Exec,
    `"${path.resolve(xdg, name, name)}"`
  );
  expectEqual(
    "Installed entry keeps its metadata (Name)",
    installed.Name,
    metadata.displayName
  );
  check(
    "Icon installed into the icon theme",
    existsSync(
      path.resolve(
        xdg,
        "icons/hicolor/256x256/apps",
        `${metadata.bundleId}.png`
      )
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

// --- runtime ----------------------------------------------------------------

/**
 * spawnSync waits even for a GUI-subsystem .exe and captures its output,
 * unlike running it from PowerShell directly
 */
interface LaunchResult {
  status: number | null;
  stdout: string;
  output: string;
  detail: string;
}

function launch(binaryPath: string, launchArgs: string[] = []): LaunchResult {
  const result = spawnSync(binaryPath, launchArgs, {
    encoding: "utf8",
    timeout: 120_000,
  });
  return {
    status: result.status,
    stdout: result.stdout ?? "",
    output: `${result.stdout ?? ""}${result.stderr ?? ""}`.trim(),
    detail: `status = ${result.status}, signal = ${result.signal}, error = ${result.error?.message}`,
  };
}

// --- main -------------------------------------------------------------------

console.log(`Pack smoke: ${platform} / ${backend} (${process.arch})`);
console.log(`Entry: ${path.relative(root, entry)}`);

const appName = "smoke";
const appOutput = path.resolve(outputRoot, "app");
const app = await packApp(entry, appName, appOutput);
console.log(`Package: ${path.relative(root, app.packageDir)}`);

check(
  "No loose binary left in outputDir",
  !existsSync(path.resolve(appOutput, appName)) &&
    !existsSync(path.resolve(appOutput, `${appName}.exe`))
);

if (platform === "macos") checkMac(app, appName);
else if (platform === "windows") await checkWindows(app, appName);
else await checkLinux(app, appName);

if (args.includes("--run")) {
  section("Launch (--selftest)");
  const selftest = launch(app.binaryPath, ["--selftest"]);
  if (selftest.output) console.log(selftest.output.replace(/^/gm, "    "));
  check("Packed app exits cleanly", selftest.status === 0, selftest.detail);

  // Pack the metadata fixture with the same options and read back what SDL
  // was told: proves packer → bundled env → setAppMetadata → SDL
  section("Runtime app metadata (SDL_GetAppMetadataProperty)");
  const fixture = await packApp(
    path.resolve(root, "scripts/fixtures/metadata-app.ts"),
    "metadata",
    path.resolve(outputRoot, "metadata")
  );
  const result = launch(fixture.binaryPath);
  const line = result.stdout
    .split("\n")
    .find((output) => output.startsWith("METADATA "));

  if (result.status !== 0 || !line) {
    check("Metadata fixture runs", false, `${result.detail}\n${result.output}`);
  } else {
    const reported = JSON.parse(line.slice("METADATA ".length)) as Record<
      string,
      string
    >;
    expectEqual("name", reported.name, metadata.displayName);
    expectEqual("version", reported.version, metadata.version);
    expectEqual("identifier", reported.identifier, metadata.bundleId);
  }
}

if (failed) {
  console.error("\nPack smoke failed.");
  process.exit(1);
}

console.log("\nPack smoke passed.");
