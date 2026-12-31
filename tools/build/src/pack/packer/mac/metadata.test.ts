import { afterEach, describe, expect, it, spyOn } from "bun:test";
import * as fsPromises from "node:fs/promises";
import { resolve } from "node:path";
import { Architecture, Platform } from "../../enums.ts";
import { writeMetadata } from "./metadata.ts";

describe("pack/packer/mac/metadata", () => {
  afterEach(() => {
    spyOn(fsPromises, "writeFile").mockRestore();
  });

  it("writes Info.plist with required and optional metadata fields", async () => {
    const writeSpy = spyOn(fsPromises, "writeFile").mockResolvedValue(
      undefined
    );

    await writeMetadata({
      entryPoint: "src/main.ts",
      outputDir: "/out",
      appDir: "/out/Demo.app",
      name: "demo",
      displayName: "Demo",
      bundleId: "com.example.demo",
      version: "1.2.3",
      buildNumber: "42",
      icon: "/assets/app.icns",
      minimumSystemVersion: "13.0",
      author: "Acme",
      description: null,
      category: "public.app-category.utilities",
      platform: Platform.MacOS,
      architecture: Architecture.ARM64,
    });

    expect(writeSpy).toHaveBeenCalledTimes(1);
    expect(writeSpy.mock.calls[0]?.[0]).toBe(
      resolve("/out/Demo.app", "Contents", "Info.plist")
    );
    const xml = writeSpy.mock.calls[0]?.[1] as string;
    expect(xml).toContain("<string>demo</string>");
    expect(xml).toContain("<string>42</string>");
    expect(xml).toContain("<string>13.0</string>");
    expect(xml).toContain("<string>app.icns</string>");
    expect(xml).toContain("NSHumanReadableCopyright");
    expect(xml).toContain("Acme");
    expect(xml).toContain("LSApplicationCategoryType");

    await writeMetadata({
      entryPoint: "src/main.ts",
      outputDir: "/out",
      appDir: "/out/Demo.app",
      name: "demo",
      displayName: "Demo",
      author: null,
      description: null,
      bundleId: "com.example.demo",
      version: "1.2.3",
      icon: "/assets/app.icns",
      platform: Platform.MacOS,
      architecture: Architecture.ARM64,
    });

    const xml2 = writeSpy.mock.calls[1]?.[1] as string;
    expect(xml2).toContain("<string>1.2.3</string>");
    expect(xml2).toContain("<string>11.0</string>");
    expect(xml2).not.toContain("NSHumanReadableCopyright");
    expect(xml2).not.toContain("LSApplicationCategoryType");

    writeSpy.mockRestore();
  });
});
