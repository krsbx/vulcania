import { afterEach, describe, expect, it } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadConfig } from "./index.ts";

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "vulcania-load-config-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe("loadConfig", () => {
  it("returns null when no config file is found", async () => {
    const dir = makeTempDir();
    writeFileSync(join(dir, "package.json"), "{}\n");

    expect(await loadConfig({ cwd: dir })).toBeNull();
  });

  it("defaults options and cwd when called with no arguments", async () => {
    const result = await loadConfig({
      stopAtPackageJson: false,
      configFiles: ["__definitely_missing_vulcania_cfg__.ts"],
    });
    expect(result).toBeNull();
  });

  it("loads a default object export", async () => {
    const dir = makeTempDir();
    const configPath = join(dir, "vulcania.config.ts");
    writeFileSync(
      configPath,
      'export default { name: "obj-app", entry: "src/index.ts", library: "libs", platform: {} };\n'
    );

    const loaded = await loadConfig({ cwd: dir });
    expect(loaded?.path).toBe(configPath);
    expect(loaded?.config.name).toBe("obj-app");
  });

  it("loads an async default function export", async () => {
    const dir = makeTempDir();
    const configPath = join(dir, "vulcania.config.ts");
    writeFileSync(
      configPath,
      'export default async () => ({ name: "fn-app", entry: "src/index.ts", library: "libs", platform: {} });\n'
    );

    const loaded = await loadConfig({ configFile: configPath });
    expect(loaded?.path).toBe(configPath);
    expect(loaded?.config.name).toBe("fn-app");
  });

  it("wraps import failures with Error message and cause", async () => {
    const dir = makeTempDir();
    const configPath = join(dir, "broken-err.config.ts");
    writeFileSync(configPath, 'throw new Error("boom");\n');

    await expect(loadConfig({ configFile: configPath })).rejects.toThrow(
      `failed to load ${configPath}: boom`
    );
  });

  it("wraps non-Error import failures using String(err)", async () => {
    const dir = makeTempDir();
    const configPath = join(dir, "broken-str.config.ts");
    writeFileSync(configPath, 'throw "plain failure";\n');

    await expect(loadConfig({ configFile: configPath })).rejects.toThrow(
      `failed to load ${configPath}: plain failure`
    );
  });

  it("throws when config has no default export", async () => {
    const dir = makeTempDir();
    const configPath = join(dir, "no-default.config.ts");
    writeFileSync(configPath, "export const x = 1;\n");

    await expect(loadConfig({ configFile: configPath })).rejects.toThrow(
      "has no default export"
    );
  });

  it("throws when config default export is null or non-object", async () => {
    const dir = makeTempDir();
    const nullPath = join(dir, "null.config.ts");
    writeFileSync(nullPath, "export default null;\n");
    await expect(loadConfig({ configFile: nullPath })).rejects.toThrow(
      "must export an object"
    );

    const primPath = join(dir, "prim.config.ts");
    writeFileSync(primPath, "export default 42;\n");
    await expect(loadConfig({ configFile: primPath })).rejects.toThrow(
      "must export an object"
    );
  });
});
