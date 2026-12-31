import { describe, expect, it } from "bun:test";
import {
  Architecture,
  Library,
  Platform,
} from "../../../shared/enums.ts";
import {
  Architecture as ReExportedArchitecture,
  AssetExtension,
  Library as ReExportedLibrary,
  Platform as ReExportedPlatform,
} from "./enums.ts";

describe("devtools shared enums", () => {
  it("re-exports shared enums identically", () => {
    expect(ReExportedArchitecture).toBe(Architecture);
    expect(ReExportedLibrary).toBe(Library);
    expect(ReExportedPlatform).toBe(Platform);
  });

  it("defines expected AssetExtension values", () => {
    expect(AssetExtension).toEqual({
      Windows: ".zip",
      Linux: ".tar.gz",
      MacOS: ".tar.gz",
    });
  });
});
