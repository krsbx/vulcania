import { describe, expect, it, spyOn } from "bun:test";
import { UsageError } from "./error.ts";
import { runCommand } from "./runner.ts";
import type { Command } from "./types.ts";

describe("runCommand", () => {
  it("parses string, boolean, choice, and number options and calls run", async () => {
    let received: Record<string, unknown> | undefined;
    const cmd: Command = {
      name: "dev",
      summary: "Dev",
      options: {
        entry: { short: "e", description: "Entry" },
        inspect: { short: "i", type: "boolean", description: "Inspect" },
        mode: { choices: ["fast", "full"], description: "Mode" },
        port: { type: "number", description: "Port" },
      },
      run: async (values) => {
        received = values;
      },
    };

    await runCommand(cmd, [
      "-e",
      "src/app.ts",
      "-i",
      "--mode",
      "fast",
      "--port",
      "6060",
    ]);

    expect(received).toEqual({
      entry: "src/app.ts",
      inspect: true,
      mode: "fast",
      port: 6060,
    });
  });

  it("prints help and skips run when --help or -h is passed", async () => {
    let called = false;
    const cmd: Command = {
      name: "dev",
      summary: "Dev",
      options: {},
      run: async () => {
        called = true;
      },
    };

    const logSpy = spyOn(console, "log").mockImplementation(() => {});
    try {
      await runCommand(cmd, ["--help"]);
      expect(called).toBe(false);
      expect(logSpy).toHaveBeenCalledTimes(1);
    } finally {
      logSpy.mockRestore();
    }
  });

  it("throws UsageError on invalid flags", async () => {
    const cmd: Command = {
      name: "dev",
      summary: "Dev",
      options: {},
      run: async () => {},
    };

    await expect(runCommand(cmd, ["--unknown"])).rejects.toBeInstanceOf(
      UsageError
    );
  });

  it("throws UsageError on invalid choice value", async () => {
    const cmd: Command = {
      name: "download",
      summary: "Download",
      options: {
        platform: { choices: ["linux", "macos"], description: "Platform" },
      },
      run: async () => {},
    };

    await expect(
      runCommand(cmd, ["--platform", "freebsd"])
    ).rejects.toThrow('Invalid --platform "freebsd"');
  });

  it("throws UsageError on non-numeric value for number option", async () => {
    const cmd: Command = {
      name: "dev",
      summary: "Dev",
      options: {
        port: { type: "number", description: "Port" },
      },
      run: async () => {},
    };

    await expect(runCommand(cmd, ["--port", "abc"])).rejects.toThrow(
      'Invalid --port "abc". Expected number'
    );
  });
});
