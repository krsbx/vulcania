import { describe, expect, it } from "bun:test";
import { virtualEntryPlugin } from "./entry.ts";

type ResolveIdFn = (source: string) => string | null;
type LoadFn = (id: string) => string | null;

describe("virtualEntryPlugin", () => {
  it("returns a plugin named virtual-entry", () => {
    const plugin = virtualEntryPlugin("virtual:entry", ["./inject.ts"]);
    expect(plugin.name).toBe("virtual-entry");
  });

  it("resolves only the configured entryId with a null-byte prefix", () => {
    const plugin = virtualEntryPlugin("virtual:entry", ["./inject.ts"]);
    const resolveId = plugin.resolveId as ResolveIdFn;

    expect(resolveId("virtual:entry")).toBe("\0virtual:entry");
    expect(resolveId("./other.ts")).toBeNull();
  });

  it("loads ordered import statements only for the resolved virtual id", () => {
    const plugin = virtualEntryPlugin("virtual:entry", [
      "./inject.ts",
      "/path/with \"quotes\"/app.ts",
    ]);
    const load = plugin.load as LoadFn;

    expect(load("virtual:entry")).toBeNull();
    expect(load("\0other")).toBeNull();
    expect(load("\0virtual:entry")).toBe(
      'import "./inject.ts";\nimport "/path/with \\"quotes\\"/app.ts";'
    );
  });

  it("returns empty string when paths list is empty", () => {
    const plugin = virtualEntryPlugin("virtual:empty", []);
    const load = plugin.load as LoadFn;

    expect(load("\0virtual:empty")).toBe("");
  });
});
