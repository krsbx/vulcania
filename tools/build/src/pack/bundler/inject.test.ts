import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { realpathSync } from "node:fs";
import { resolve } from "node:path";
import { LIBRARY_ENV, WORKERS_DIR_ENV } from "../../../../shared/constants.ts";
import { Library } from "../enums.ts";
import {
  getHostPlatform,
  resolveLibraryFileName,
  resolveRelativeLibraryDir,
  resolveRelativeWorkerDir,
} from "../resolver.ts";

describe("pack/bundler/inject", () => {
  const savedEnv: Record<string, string | undefined> = {};
  const keys = [
    WORKERS_DIR_ENV,
    ...Object.values(Library).map((lib) => LIBRARY_ENV[lib]),
  ];

  beforeAll(() => {
    for (const key of keys) {
      savedEnv[key] = process.env[key];
      delete process.env[key];
    }
  });

  afterAll(() => {
    for (const key of keys) {
      const value = savedEnv[key];
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  it("populates worker dir and all library env vars relative to process.execPath", async () => {
    await import("./inject.ts");

    const platform = getHostPlatform();
    const execPath = realpathSync(process.execPath);

    expect(process.env[WORKERS_DIR_ENV]).toBe(
      resolve(execPath, resolveRelativeWorkerDir(platform))
    );

    for (const library of Object.values(Library)) {
      expect(process.env[LIBRARY_ENV[library]]).toBe(
        resolve(
          execPath,
          resolveRelativeLibraryDir(platform),
          resolveLibraryFileName(library, platform)
        )
      );
    }
  });
});
