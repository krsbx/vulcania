import { afterEach, describe, expect, mock, test } from "bun:test";
import { VideoErrorCode } from "../enums.ts";
import { VideoError } from "../error.ts";

const actualBindings = await import("@vulcania/bindings");
const originalResolveDylib = actualBindings.resolveDylib;
const mockResolveDylib = mock(originalResolveDylib);

mock.module("@vulcania/bindings", () => ({
  ...actualBindings,
  resolveDylib: mockResolveDylib,
}));

const { resolveLibrary } = await import("./path.ts");

const ENV_KEY = "VULCANIA_VIDEO_PATH";
const originalEnv = process.env[ENV_KEY];

afterEach(() => {
  mockResolveDylib.mockReset();
  mockResolveDylib.mockImplementation(originalResolveDylib);
  if (originalEnv === undefined) {
    delete process.env[ENV_KEY];
  } else {
    process.env[ENV_KEY] = originalEnv;
  }
});

describe("resolveLibrary", () => {
  test("returns VULCANIA_VIDEO_PATH override when set", () => {
    const customPath = "/custom/path/libvulcania_video.dylib";
    process.env[ENV_KEY] = customPath;

    expect(resolveLibrary()).toBe(customPath);
  });

  test("falls back to default candidate when env override is unset", () => {
    delete process.env[ENV_KEY];

    expect(resolveLibrary()).toContain("libvulcania_video");
  });

  test("wraps resolveDylib Error in VideoError with MissingDecoder", () => {
    const cause = new Error("dylib not found");
    mockResolveDylib.mockImplementation(() => {
      throw cause;
    });

    try {
      resolveLibrary();
      expect.unreachable("expected resolveLibrary to throw");
    } catch (err) {
      expect(err).toBeInstanceOf(VideoError);
      expect((err as VideoError).code).toBe(VideoErrorCode.MissingDecoder);
      expect((err as VideoError).message).toBe("dylib not found");
      expect((err as VideoError).cause).toBe(cause);
    }
  });

  test("wraps non-Error throw from resolveDylib into VideoError", () => {
    mockResolveDylib.mockImplementation(() => {
      throw "string failure";
    });

    try {
      resolveLibrary();
      expect.unreachable("expected resolveLibrary to throw");
    } catch (err) {
      expect(err).toBeInstanceOf(VideoError);
      expect((err as VideoError).code).toBe(VideoErrorCode.MissingDecoder);
      expect((err as VideoError).message).toBe("string failure");
    }
  });
});