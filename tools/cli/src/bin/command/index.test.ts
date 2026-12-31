import { describe, expect, it } from "bun:test";
import { configOption, defineCommand } from "./index.ts";

describe("defineCommand", () => {
  it("returns the command object unchanged", () => {
    const cmd = {
      name: "test",
      summary: "Test command",
      options: { config: configOption },
      run: async (): Promise<void> => {},
    };

    expect(defineCommand(cmd)).toBe(cmd);
    expect(configOption.short).toBe("c");
    expect(configOption.argument).toBe("PATH");
  });
});
