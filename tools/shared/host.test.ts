import { afterEach, describe, expect, it } from "bun:test";
import { Architecture, Platform } from "./enums.ts";
import { getHostArchitecture, getHostPlatform } from "./host.ts";

const originalPlatform = Object.getOwnPropertyDescriptor(process, "platform");
const originalArch = Object.getOwnPropertyDescriptor(process, "arch");

function setPlatform(value: string): void {
  Object.defineProperty(process, "platform", {
    value,
    configurable: true,
    enumerable: true,
  });
}

function setArch(value: string): void {
  Object.defineProperty(process, "arch", {
    value,
    configurable: true,
    enumerable: true,
  });
}

afterEach(() => {
  if (originalPlatform) {
    Object.defineProperty(process, "platform", originalPlatform);
  }
  if (originalArch) {
    Object.defineProperty(process, "arch", originalArch);
  }
});

describe("getHostPlatform", () => {
  it("maps win32 to Platform.Windows", () => {
    setPlatform("win32");
    expect(getHostPlatform()).toBe(Platform.Windows);
  });

  it("maps darwin to Platform.MacOS", () => {
    setPlatform("darwin");
    expect(getHostPlatform()).toBe(Platform.MacOS);
  });

  it("maps linux to Platform.Linux", () => {
    setPlatform("linux");
    expect(getHostPlatform()).toBe(Platform.Linux);
  });

  it("throws on unsupported platform", () => {
    setPlatform("freebsd");
    expect(() => getHostPlatform()).toThrow("Unsupported platform: freebsd!");
  });
});

describe("getHostArchitecture", () => {
  it("maps x64 to Architecture.X64", () => {
    setArch("x64");
    expect(getHostArchitecture()).toBe(Architecture.X64);
  });

  it("maps arm64 to Architecture.ARM64", () => {
    setArch("arm64");
    expect(getHostArchitecture()).toBe(Architecture.ARM64);
  });

  it("throws on unsupported architecture", () => {
    setArch("ia32");
    expect(() => getHostArchitecture()).toThrow(
      "Unsupported architecture: ia32!"
    );
  });
});
