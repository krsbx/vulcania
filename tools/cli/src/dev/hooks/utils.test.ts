import { describe, expect, it } from "bun:test";
import { RUNTIME_URL } from "../runtime/index.ts";
import {
  canInstallDevHooks,
  entrySpecifier,
  importSources,
  versionOf,
} from "./utils.ts";

describe("versionOf", () => {
  it("returns null for undefined or non-file URLs", () => {
    expect(versionOf(undefined)).toBeNull();
    expect(versionOf("https://example.com/a.ts?v=3")).toBeNull();
  });

  it("extracts the ?v= query param from file URLs", () => {
    expect(versionOf("file:///tmp/app.ts?v=7")).toBe("7");
    expect(versionOf("file:///tmp/app.ts")).toBeNull();
  });
});

describe("entrySpecifier", () => {
  it("appends ?v=N to the entry path under Bun", () => {
    expect(entrySpecifier("/tmp/entry.ts", 2)).toBe("/tmp/entry.ts?v=2");
  });
});

describe("canInstallDevHooks", () => {
  it("returns true when Bun.plugin is available", () => {
    expect(canInstallDevHooks()).toBe(true);
  });
});

describe("importSources", () => {
  it("re-exports real package and wraps App using RUNTIME_URL", () => {
    const src = importSources("file:///real/app/index.js");
    expect(src).toContain(
      'import { App as RealApp } from "file:///real/app/index.js";'
    );
    expect(src).toContain(`import { wrapApp } from "${RUNTIME_URL}";`);
    expect(src).toContain('export * from "file:///real/app/index.js";');
    expect(src).toContain("export const App = wrapApp(RealApp);");
  });
});
