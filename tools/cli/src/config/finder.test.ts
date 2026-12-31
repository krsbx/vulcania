import { afterEach, describe, expect, it, spyOn } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { findConfigPath, resolveConfigPath } from "./finder.ts";

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "vulcania-finder-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe("findConfigPath", () => {
  it("finds a config file in the starting directory", async () => {
    const dir = makeTempDir();
    const configPath = join(dir, "vulcania.config.ts");
    writeFileSync(configPath, "export default {};\n");

    expect(await findConfigPath(dir)).toBe(configPath);
  });

  it("warns and picks the first match when multiple configs exist in a dir", async () => {
    const dir = makeTempDir();
    const tsPath = join(dir, "vulcania.config.ts");
    const jsPath = join(dir, "vulcania.config.js");
    writeFileSync(tsPath, "export default {};\n");
    writeFileSync(jsPath, "export default {};\n");

    const warnSpy = spyOn(console, "warn").mockImplementation(() => {});
    try {
      expect(await findConfigPath(dir)).toBe(tsPath);
      expect(warnSpy).toHaveBeenCalledTimes(1);
    } finally {
      warnSpy.mockRestore();
    }
  });

  it("walks up to parent directory when package.json is not reached", async () => {
    const root = makeTempDir();
    const nested = join(root, "a", "b");
    mkdirSync(nested, { recursive: true });
    const configPath = join(root, "vulcania.config.mjs");
    writeFileSync(configPath, "export default {};\n");

    expect(await findConfigPath(nested)).toBe(configPath);
  });

  it("stops at the first directory containing package.json by default", async () => {
    const root = makeTempDir();
    const pkg = join(root, "pkg");
    const nested = join(pkg, "src");
    mkdirSync(nested, { recursive: true });
    writeFileSync(join(root, "vulcania.config.ts"), "export default {};\n");
    writeFileSync(join(pkg, "package.json"), "{}\n");

    expect(await findConfigPath(nested)).toBeNull();
    expect(await findConfigPath(nested, { stopAtPackageJson: false })).toBe(
      join(root, "vulcania.config.ts")
    );
  });

  it("supports custom configFiles and returns null at filesystem root", async () => {
    const dir = makeTempDir();
    expect(
      await findConfigPath(dir, {
        stopAtPackageJson: false,
        configFiles: ["__definitely_missing_vulcania_cfg__.ts"],
      })
    ).toBeNull();
  });

  it("defaults cwd to process.cwd()", async () => {
    const result = await findConfigPath(undefined, {
      stopAtPackageJson: false,
      configFiles: ["__definitely_missing_vulcania_cfg__.ts"],
    });
    expect(result).toBeNull();
  });
});

describe("resolveConfigPath", () => {
  it("resolves an explicit absolute path when it exists", async () => {
    const dir = makeTempDir();
    const configPath = join(dir, "custom.config.ts");
    writeFileSync(configPath, "export default {};\n");

    expect(await resolveConfigPath(dir, configPath)).toBe(configPath);
  });

  it("resolves an explicit relative path against cwd", async () => {
    const dir = makeTempDir();
    const configPath = join(dir, "sub", "custom.config.ts");
    mkdirSync(join(dir, "sub"), { recursive: true });
    writeFileSync(configPath, "export default {};\n");

    expect(await resolveConfigPath(dir, "sub/custom.config.ts")).toBe(
      resolve(dir, "sub/custom.config.ts")
    );
  });

  it("throws when an explicit config path does not exist", async () => {
    const dir = makeTempDir();
    await expect(resolveConfigPath(dir, "missing.config.ts")).rejects.toThrow(
      "Config file not found"
    );
  });

  it("falls back to findConfigPath when source is omitted", async () => {
    const dir = makeTempDir();
    const configPath = join(dir, "vulcania.config.ts");
    writeFileSync(configPath, "export default {};\n");

    expect(await resolveConfigPath(dir)).toBe(configPath);
  });

  it("uses process.cwd() default when cwd is undefined", async () => {
    const result = await resolveConfigPath(undefined, null, {
      stopAtPackageJson: false,
      configFiles: ["__definitely_missing_vulcania_cfg__.ts"],
    });
    expect(result).toBeNull();
  });
});
