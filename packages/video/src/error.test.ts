import { describe, expect, test } from "bun:test";
import { VideoErrorCode } from "./enums.ts";
import { VideoError } from "./error.ts";

describe("VideoError", () => {
  test("extends Error with name and code", () => {
    const err = new VideoError(VideoErrorCode.OpenFailed, "bad file");

    expect(err).toBeInstanceOf(Error);
    expect(err).toBeInstanceOf(VideoError);
    expect(err.name).toBe("VideoError");
    expect(err.code).toBe(VideoErrorCode.OpenFailed);
    expect(err.message).toBe("bad file");
    expect(err.cause).toBeUndefined();
  });

  test("preserves cause option", () => {
    const cause = new Error("root failure");
    const err = new VideoError(VideoErrorCode.MissingDecoder, "not found", {
      cause,
    });

    expect(err.code).toBe(VideoErrorCode.MissingDecoder);
    expect(err.cause).toBe(cause);
  });
});