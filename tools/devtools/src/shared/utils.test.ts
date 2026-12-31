import { describe, expect, it } from "bun:test";
import { AssetExtension, Platform } from "./enums.ts";
import {
  getAssetExtension,
  getHostArchitecture,
  getHostPlatform,
} from "./utils.ts";

describe("devtools shared utils", () => {
  it("re-exports host helpers", () => {
    expect(typeof getHostPlatform).toBe("function");
    expect(typeof getHostArchitecture).toBe("function");
  });

  it("maps platforms to asset extensions", () => {
    expect(getAssetExtension(Platform.Windows)).toBe(AssetExtension.Windows);
    expect(getAssetExtension(Platform.Linux)).toBe(AssetExtension.Linux);
    expect(getAssetExtension(Platform.MacOS)).toBe(AssetExtension.MacOS);
  });

  it("throws on unsupported platform", () => {
    expect(() => getAssetExtension("freebsd" as Platform)).toThrow(
      "Unsupported platform: freebsd!"
    );
  });
});
