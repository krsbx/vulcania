import { afterEach, describe, expect, it, spyOn } from "bun:test";
import * as commandMod from "./command/index.ts";
import { UsageError } from "./command/error.ts";

const originalArgv = process.argv;
const originalExitCode = process.exitCode;

afterEach(() => {
  process.argv = originalArgv;
  process.exitCode = originalExitCode ?? 0;
});

async function flush(): Promise<void> {
  await new Promise((r) => setTimeout(r, 10));
}

async function importFresh(query: string): Promise<void> {
  await import(`./index.ts?${query}`);
}

describe("CLI bin entrypoint", () => {
  it("prints help when invoked with no command or --help", async () => {
    const logSpy = spyOn(console, "log").mockImplementation(() => {});
    try {
      process.argv = ["node", "vulcania", "--help"];
      await importFresh("case=help");
      await flush();

      expect(logSpy).toHaveBeenCalledTimes(1);
      expect(String(logSpy.mock.calls[0]?.[0])).toContain("Usage: vulcania");
    } finally {
      logSpy.mockRestore();
    }
  });

  it("sets exitCode 2 on unknown command (UsageError without command)", async () => {
    const errSpy = spyOn(console, "error").mockImplementation(() => {});
    try {
      process.argv = ["node", "vulcania", "nope"];
      await importFresh("case=unknown");
      await flush();

      expect(process.exitCode).toBe(2);
      expect(String(errSpy.mock.calls[0]?.[0])).toContain(
        'Unknown command "nope"'
      );
      expect(String(errSpy.mock.calls[0]?.[0])).toContain("vulcania --help");
    } finally {
      errSpy.mockRestore();
    }
  });

  it("runs a known command and prints command-specific help on UsageError", async () => {
    const runSpy = spyOn(commandMod, "runCommand").mockRejectedValue(
      new UsageError("bad option", "dev")
    );
    const errSpy = spyOn(console, "error").mockImplementation(() => {});
    try {
      process.argv = ["node", "vulcania", "dev", "--bad"];
      await importFresh("case=usage-cmd");
      await flush();

      expect(runSpy).toHaveBeenCalledTimes(1);
      expect(process.exitCode).toBe(2);
      expect(String(errSpy.mock.calls[0]?.[0])).toContain(
        "vulcania dev --help"
      );
    } finally {
      runSpy.mockRestore();
      errSpy.mockRestore();
    }
  });

  it("sets exitCode 1 on runtime Error and non-Error rejection", async () => {
    const errSpy = spyOn(console, "error").mockImplementation(() => {});
    const runSpy = spyOn(commandMod, "runCommand").mockRejectedValueOnce(
      new Error("[Vulcania CLI] boom")
    );
    try {
      process.argv = ["node", "vulcania", "dev"];
      await importFresh("case=err");
      await flush();
      expect(process.exitCode).toBe(1);
      expect(errSpy).toHaveBeenCalledWith("[Vulcania CLI] boom");

      runSpy.mockRejectedValueOnce("raw failure");
      process.argv = ["node", "vulcania", "pack"];
      await importFresh("case=non-err");
      await flush();
      expect(process.exitCode).toBe(1);
      expect(errSpy).toHaveBeenCalledWith("raw failure");
    } finally {
      runSpy.mockRestore();
      errSpy.mockRestore();
    }
  });
});
