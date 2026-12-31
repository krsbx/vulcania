import { afterEach, beforeEach, describe, expect, it, spyOn } from "bun:test";
import * as fsPromises from "node:fs/promises";
import { resolve } from "node:path";
import { writeScripts } from "./scripts.ts";

describe("pack/packer/linux/scripts", () => {
  let writeSpy: ReturnType<typeof spyOn<typeof fsPromises, "writeFile">>;
  let chmodSpy: ReturnType<typeof spyOn<typeof fsPromises, "chmod">>;

  beforeEach(() => {
    writeSpy = spyOn(fsPromises, "writeFile").mockResolvedValue(undefined);
    chmodSpy = spyOn(fsPromises, "chmod").mockResolvedValue(undefined);
  });

  afterEach(() => {
    writeSpy.mockRestore();
    chmodSpy.mockRestore();
  });

  it("writes executable install.sh and uninstall.sh with shell-escaped values", async () => {
    await writeScripts({
      packageDir: "/out/pkg",
      name: "demo",
      bundleId: "com.example.demo",
      displayName: "Demo's App",
      iconExt: ".png",
    });

    expect(writeSpy).toHaveBeenCalledTimes(2);
    expect(writeSpy.mock.calls[0]?.[0]).toBe(resolve("/out/pkg", "install.sh"));
    expect(writeSpy.mock.calls[1]?.[0]).toBe(
      resolve("/out/pkg", "uninstall.sh")
    );
    expect(writeSpy.mock.calls[0]?.[1]).toContain("DISPLAY_NAME='Demo'\\''s App'");
    expect(writeSpy.mock.calls[0]?.[1]).toContain("icons/hicolor/256x256/apps");
    expect(chmodSpy).toHaveBeenCalledWith(
      resolve("/out/pkg", "install.sh"),
      0o755
    );
    expect(chmodSpy).toHaveBeenCalledWith(
      resolve("/out/pkg", "uninstall.sh"),
      0o755
    );
  });

  it("uses scalable icon directory for svg icons", async () => {
    await writeScripts({
      packageDir: "/out/pkg",
      name: "demo",
      bundleId: "com.example.demo",
      displayName: "Demo",
      iconExt: ".svg",
    });

    expect(writeSpy.mock.calls[0]?.[1]).toContain(
      "icons/hicolor/scalable/apps"
    );
    expect(writeSpy.mock.calls[1]?.[1]).toContain(
      "icons/hicolor/scalable/apps"
    );
  });
});
