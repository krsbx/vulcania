import { describe, expect, it } from "bun:test";
import {
  Architecture,
  Library,
  Platform,
} from "../../../shared/enums.ts";
import {
  Architecture as ReExportedArchitecture,
  Library as ReExportedLibrary,
  LibraryRelativeDir,
  Platform as ReExportedPlatform,
  WorkerRelativeDir,
} from "./enums.ts";

describe("pack enums", () => {
  it("re-exports shared enums identically", () => {
    expect(ReExportedArchitecture).toBe(Architecture);
    expect(ReExportedLibrary).toBe(Library);
    expect(ReExportedPlatform).toBe(Platform);
  });

  it("defines expected LibraryRelativeDir values", () => {
    expect(LibraryRelativeDir).toEqual({
      Windows: "../lib",
      Linux: "../lib",
      MacOS: "../../Resources/lib",
    });
  });

  it("defines expected WorkerRelativeDir values", () => {
    expect(WorkerRelativeDir).toEqual({
      Windows: "../workers",
      Linux: "../workers",
      MacOS: "../../Resources/workers",
    });
  });
});
