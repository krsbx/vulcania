import { describe, expect, it } from "bun:test";
import { execFileAsync } from "./runtime.ts";

describe("execFileAsync", () => {
  it("executes a command without a shell and returns stdout", async () => {
    const result = await execFileAsync(process.execPath, [
      "-e",
      "console.log('hello-runtime')",
    ]);

    expect(result.stdout.trim()).toBe("hello-runtime");
  });
});
