import { afterEach, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { installDevHooks } from "./bun.ts";

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "vulcania-bun-hooks-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe("bun installDevHooks", () => {
  it("versions project files, ignores node_modules and unversioned importers, handles missing imports, and wraps @vulcania/app", async () => {
    const dir = makeTempDir();
    const nmDir = join(dir, "node_modules", "fake-pkg");
    const appDir = join(dir, "node_modules", "@vulcania", "app");
    mkdirSync(nmDir, { recursive: true });
    mkdirSync(appDir, { recursive: true });

    writeFileSync(join(nmDir, "index.js"), "export const nm = 42;\n");
    writeFileSync(
      join(appDir, "package.json"),
      JSON.stringify({ name: "@vulcania/app", main: "index.js" })
    );
    writeFileSync(
      join(appDir, "index.js"),
      "export class App { async run() {} }\nexport const extra = 1;\n"
    );

    const childPath = join(dir, "child.ts");
    writeFileSync(childPath, "export const child = 'ok';\n");

    const entryPath = join(dir, "entry.ts");
    writeFileSync(
      entryPath,
      [
        'import { child } from "./child.ts";',
        'import { nm } from "./node_modules/fake-pkg/index.js";',
        'import { App, extra } from "@vulcania/app";',
        "let missingError: unknown = null;",
        "try {",
        '  await import("./does-not-exist.ts");',
        "} catch (err) {",
        "  missingError = err;",
        "}",
        "export { App, child, extra, missingError, nm };",
      ].join("\n")
    );

    const reported: string[] = [];
    installDevHooks((file) => reported.push(file));

    // Unversioned import outside the entry graph is ignored
    const plain = (await import(childPath)) as { child: string };
    expect(plain.child).toBe("ok");
    expect(reported).toEqual([]);

    // Versioned entry import triggers onResolve + onLoad across all branches
    const mod = (await import(`${entryPath}?v=3`)) as {
      App: new () => unknown;
      child: string;
      extra: number;
      missingError: unknown;
      nm: number;
    };

    expect(mod.child).toBe("ok");
    expect(mod.nm).toBe(42);
    expect(mod.extra).toBe(1);
    expect(typeof mod.App).toBe("function");
    expect(mod.missingError).toBeTruthy();
    expect(reported.some((f) => f.endsWith("child.ts"))).toBe(true);
    expect(reported.some((f) => f.includes("node_modules"))).toBe(false);
  });
});
