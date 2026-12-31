import { afterEach, beforeEach, describe, expect, it, spyOn } from "bun:test";
import { type NtExecutableResource, Resource } from "resedit";
import { Architecture, Platform } from "../../enums.ts";
import type { WindowsPackOptions } from "../types.ts";
import { patchExe, resolveWindowsMetadata } from "./metadata.ts";

function makeOptions(
  overrides: Partial<WindowsPackOptions> = {}
): WindowsPackOptions {
  return {
    entryPoint: "src/main.ts",
    outputDir: "/out",
    name: "demo",
    displayName: "Demo",
    author: null,
    description: null,
    icon: "",
    bundleId: "com.example.demo",
    version: "1.2.3",
    platform: Platform.Windows,
    architecture: Architecture.X64,
    ...overrides,
  };
}

describe("resolveWindowsMetadata", () => {
  it("resolves explicit fields and fallback values", () => {
    expect(
      resolveWindowsMetadata(
        makeOptions({
          console: true,
          icon: "app.ico",
          companyName: "Acme Corp",
          author: "Alice",
          fileDescription: "File Desc",
          description: "Desc",
          copyright: "Custom © 2025",
        })
      )
    ).toEqual({
      hideConsole: false,
      icon: "app.ico",
      title: "Demo",
      publisher: "Acme Corp",
      version: "1.2.3",
      description: "File Desc",
      copyright: "Custom © 2025",
    });

    const fallback = resolveWindowsMetadata(
      makeOptions({ author: "Bob", description: "App Desc" })
    );
    expect(fallback.hideConsole).toBe(true);
    expect(fallback.icon).toBeUndefined();
    expect(fallback.publisher).toBe("Bob");
    expect(fallback.description).toBe("App Desc");
    expect(fallback.copyright).toContain("Bob");

    const minimal = resolveWindowsMetadata(makeOptions());
    expect(minimal.publisher).toBeUndefined();
    expect(minimal.description).toBe("Demo");
    expect(minimal.copyright).toBeUndefined();
  });
});

describe("patchExe", () => {
  let viFromSpy: ReturnType<
    typeof spyOn<typeof Resource.VersionInfo, "fromEntries">
  >;
  const resource = { entries: [] } as unknown as NtExecutableResource;

  beforeEach(() => {
    viFromSpy = spyOn(Resource.VersionInfo, "fromEntries");
  });

  afterEach(() => {
    viFromSpy.mockRestore();
  });

  it("throws when binary has no VERSIONINFO resource", async () => {
    viFromSpy.mockReturnValue([] as never);

    await expect(patchExe({ ...makeOptions(), resource })).rejects.toThrow(
      "No VERSIONINFO resource found"
    );
  });

  it("updates file/product versions and string values using existing or fallback language", async () => {
    const setFileVersion = spyOn(
      { fn: (): void => {} },
      "fn"
    );
    const setProductVersion = spyOn(
      { fn: (): void => {} },
      "fn"
    );
    const setStringValues = spyOn(
      { fn: (): void => {} },
      "fn"
    );
    const outputToResourceEntries = spyOn(
      { fn: (): void => {} },
      "fn"
    );

    const fakeVi = {
      getAllLanguagesForStringValues: (): Array<{
        lang: number;
        codepage: number;
      }> => [{ lang: 2057, codepage: 1200 }],
      setFileVersion,
      setProductVersion,
      setStringValues,
      outputToResourceEntries,
    };
    viFromSpy.mockReturnValue([fakeVi] as never);

    await patchExe({
      ...makeOptions({ author: "Acme", description: "Nice app" }),
      resource,
    });

    expect(setFileVersion).toHaveBeenCalledWith(1, 2, 3, 0, 2057);
    expect(setProductVersion).toHaveBeenCalledWith(1, 2, 3, 0, 2057);
    expect(setStringValues).toHaveBeenCalledWith(
      { lang: 2057, codepage: 1200 },
      expect.objectContaining({
        ProductName: "Demo",
        FileDescription: "Nice app",
        FileVersion: "1.2.3",
        ProductVersion: "1.2.3",
        CompanyName: "Acme",
        InternalName: "demo",
        OriginalFilename: "demo.exe",
        Comments: "Nice app",
      })
    );
    expect(outputToResourceEntries).toHaveBeenCalledWith(resource.entries);

    // Fallback language when empty
    fakeVi.getAllLanguagesForStringValues = () => [];
    await patchExe({ ...makeOptions(), resource });

    expect(setFileVersion).toHaveBeenLastCalledWith(1, 2, 3, 0, 1033);
    expect(setStringValues).toHaveBeenLastCalledWith(
      { lang: 1033, codepage: 1200 },
      expect.objectContaining({
        CompanyName: "",
        LegalCopyright: "",
        Comments: "",
      })
    );
  });
});
