import { describe, expect, test } from "bun:test";
import { resolve } from "node:path";
import { isIgnored } from "../src/dev/watcher.ts";

const root = resolve("/project");
const at = (path: string): string => resolve(root, path);

describe("isIgnored", () => {
  test("source files under the root reload", () => {
    for (const file of [
      "src/app.ts",
      "src/ui/button.tsx",
      "lib.mjs",
      "data.json",
    ]) {
      expect(isIgnored(at(file), root)).toBe(false);
    }
  });

  test("non-source files never reload", () => {
    for (const file of [
      "src/app.ts~",
      ".app.ts.swp",
      "assets/icon.png",
      "README.md",
    ]) {
      expect(isIgnored(at(file), root)).toBe(true);
    }
  });

  test("node_modules and .git are ignored at any depth", () => {
    expect(isIgnored(at("node_modules/pkg/index.js"), root)).toBe(true);
    expect(isIgnored(at("packages/a/node_modules/b/index.js"), root)).toBe(
      true
    );
    expect(isIgnored(at(".git/hooks/pre-commit.js"), root)).toBe(true);
  });

  test("ignored directories cover everything inside them", () => {
    const ignore = [at("dist"), at("ffi")];

    expect(isIgnored(at("dist/bundle.js"), root, ignore)).toBe(true);
    expect(isIgnored(at("ffi/macos-arm64/x.json"), root, ignore)).toBe(true);
    // Same prefix, different directory
    expect(isIgnored(at("distribution/app.ts"), root, ignore)).toBe(false);
  });
});
