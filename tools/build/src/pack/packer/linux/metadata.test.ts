import { afterEach, describe, expect, it, spyOn } from "bun:test";
import * as fsPromises from "node:fs/promises";
import { resolve } from "node:path";
import { Architecture, Platform } from "../../enums.ts";
import { writeDesktop } from "./metadata.ts";

describe("pack/packer/linux/metadata", () => {
  afterEach(() => {
    spyOn(fsPromises, "writeFile").mockRestore();
  });

  it("writes a desktop entry with explicit categories and default Utility fallback", async () => {
    const writeSpy = spyOn(fsPromises, "writeFile").mockResolvedValue(
      undefined
    );

    await writeDesktop({
      entryPoint: "src/main.ts",
      outputDir: "/out",
      packageDir: "/out/pkg",
      name: "demo",
      displayName: "Demo App",
      author: null,
      genericName: "Viewer",
      description: "Demo description",
      bundleId: "com.example.demo",
      version: "1.0.0",
      icon: "app.png",
      platform: Platform.Linux,
      architecture: Architecture.X64,
      categories: ["Graphics", "Audio"],
    });

    expect(writeSpy).toHaveBeenCalledWith(
      resolve("/out/pkg", "com.example.demo.desktop"),
      expect.stringContaining("Categories=Graphics;Audio;")
    );
    expect(writeSpy.mock.calls[0]?.[1]).toContain("Name=Demo App");
    expect(writeSpy.mock.calls[0]?.[1]).toContain(
      "StartupWMClass=com.example.demo"
    );

    await writeDesktop({
      entryPoint: "src/main.ts",
      outputDir: "/out",
      packageDir: "/out/pkg",
      name: "demo",
      displayName: "Demo App",
      author: null,
      description: null,
      bundleId: "com.example.demo",
      version: "1.0.0",
      icon: "app.png",
      platform: Platform.Linux,
      architecture: Architecture.X64,
      categories: [],
    });

    expect(writeSpy.mock.calls[1]?.[1]).toContain("Categories=Utility;");

    writeSpy.mockRestore();
  });
});
