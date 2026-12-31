import { describe, expect, it } from "bun:test";
import { UsageError } from "./error.ts";

describe("UsageError", () => {
  it("stores message and optional command name", () => {
    const withCmd = new UsageError("bad flag", "dev");
    expect(withCmd).toBeInstanceOf(Error);
    expect(withCmd.message).toBe("bad flag");
    expect(withCmd.command).toBe("dev");

    const withoutCmd = new UsageError("unknown");
    expect(withoutCmd.message).toBe("unknown");
    expect(withoutCmd.command).toBeUndefined();
  });
});
