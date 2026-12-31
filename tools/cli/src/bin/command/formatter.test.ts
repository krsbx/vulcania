import { describe, expect, it } from "bun:test";
import { formatCommandHelp, formatFlag, formatHelp } from "./formatter.ts";
import type { Command } from "./types.ts";

describe("formatFlag", () => {
  it("formats boolean flags with and without short flag", () => {
    expect(
      formatFlag("inspect", {
        short: "i",
        type: "boolean",
        description: "Inspect",
      })
    ).toBe("-i, --inspect");
    expect(
      formatFlag("verbose", { type: "boolean", description: "Verbose" })
    ).toBe("    --verbose");
  });

  it("formats choice, custom argument, and default VALUE flags", () => {
    expect(
      formatFlag("platform", {
        short: "p",
        choices: ["linux", "macos"],
        description: "Platform",
      })
    ).toBe("-p, --platform {linux,macos}");
    expect(
      formatFlag("out", { argument: "PATH", description: "Output path" })
    ).toBe("    --out PATH");
    expect(formatFlag("name", { description: "Name" })).toBe(
      "    --name VALUE"
    );
  });
});

describe("formatCommandHelp", () => {
  it("formats usage, summary, options, and built-in help flag", () => {
    const cmd: Command = {
      name: "demo",
      summary: "Run demo",
      options: {
        port: { short: "p", argument: "PORT", description: "Port number" },
      },
      run: async () => {},
    };

    const output = formatCommandHelp(cmd);
    expect(output).toContain("Usage: vulcania demo [options]");
    expect(output).toContain("Run demo");
    expect(output).toContain("-p, --port PORT");
    expect(output).toContain("-h, --help");
  });
});

describe("formatHelp", () => {
  it("formats top-level CLI help with all commands", () => {
    const commands: Command[] = [
      { name: "dev", summary: "Run dev", options: {}, run: async () => {} },
      { name: "pack", summary: "Pack app", options: {}, run: async () => {} },
    ];

    const output = formatHelp("Vulcania CLI", commands);
    expect(output).toContain("Usage: vulcania <command> [options]");
    expect(output).toContain("Vulcania CLI");
    expect(output).toContain("dev");
    expect(output).toContain("pack");
  });
});
