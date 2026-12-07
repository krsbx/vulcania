import type { Command, CommandOption } from "./types.ts";

export { UsageError } from "./error.ts";
export { formatFlag, formatHelp } from "./formatter.ts";
export { runCommand } from "./runner.ts";

/** Identity helper: infers the option names and choice unions for `run` */
export function defineCommand<const O extends Record<string, CommandOption>>(
  command: Command<O>
): Command<O> {
  return command;
}

/** `--config`, shared by every command that reads a config */
export const configOption = {
  short: "c",
  argument: "PATH",
  description:
    "Config file to use (default: the nearest vulcania.config.*, searching up to the package root)",
} as const satisfies CommandOption;
