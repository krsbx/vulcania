import { afterEach, describe, expect, it } from "bun:test";
import { delimiter, join } from "node:path";
import { preferWindowsTar } from "./path.ts";

describe("pack/sea/node/path", () => {
  const originalPlatform = Object.getOwnPropertyDescriptor(
    process,
    "platform"
  );
  const originalPath = process.env.PATH;
  const originalSystemRoot = process.env.SystemRoot;

  afterEach(() => {
    if (originalPlatform) {
      Object.defineProperty(process, "platform", originalPlatform);
    }
    if (originalPath === undefined) delete process.env.PATH;
    else process.env.PATH = originalPath;

    if (originalSystemRoot === undefined) delete process.env.SystemRoot;
    else process.env.SystemRoot = originalSystemRoot;
  });

  it("returns a no-op on non-win32 platforms", () => {
    Object.defineProperty(process, "platform", {
      value: "linux",
      configurable: true,
    });
    process.env.PATH = "/usr/bin";

    const restore = preferWindowsTar();
    expect(process.env.PATH).toBe("/usr/bin");
    restore();
    expect(process.env.PATH).toBe("/usr/bin");
  });

  it("prepends SystemRoot\\System32 and restores previous PATH on win32", () => {
    Object.defineProperty(process, "platform", {
      value: "win32",
      configurable: true,
    });
    process.env.SystemRoot = "D:\\Win";
    process.env.PATH = "C:\\msys\\bin";

    const restore = preferWindowsTar();
    expect(process.env.PATH).toBe(
      `${join("D:\\Win", "System32")}${delimiter}C:\\msys\\bin`
    );

    restore();
    expect(process.env.PATH).toBe("C:\\msys\\bin");
  });

  it("falls back to C:\\Windows and deletes PATH on restore when initially undefined", () => {
    Object.defineProperty(process, "platform", {
      value: "win32",
      configurable: true,
    });
    delete process.env.SystemRoot;
    delete process.env.PATH;

    const restore = preferWindowsTar();
    expect(process.env.PATH as string | undefined).toBe(
      `${join("C:\\Windows", "System32")}${delimiter}`
    );

    restore();
    expect(process.env.PATH).toBeUndefined();
  });
});
