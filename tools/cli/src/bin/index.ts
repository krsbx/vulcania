#!/usr/bin/env node

import { formatHelp, runCommand, UsageError } from "./command/index.ts";
import type { Command } from "./command/types.ts";
import { devCommand } from "./dev.ts";
import { downloadCommand } from "./download.ts";
import { packCommand } from "./pack.ts";

const description =
  "The vulcania CLI: download the pre-built SDL libraries, run your app with hot reload, and pack it for Windows, macOS and Linux.";

// Listed in workflow order: download the libraries, develop, ship
const commands: Command[] = [downloadCommand, devCommand, packCommand];

async function main(args: string[]): Promise<void> {
  const [name, ...rest] = args;

  if (!name || name === "-h" || name === "--help") {
    console.log(formatHelp(description, commands));
    return;
  }

  const command = commands.find((c) => c.name === name);

  if (!command) {
    throw new UsageError(`Unknown command "${name}"`);
  }

  await runCommand(command, rest);
}

main(process.argv.slice(2)).catch((err: unknown) => {
  if (err instanceof UsageError) {
    const help = err.command
      ? `vulcania ${err.command} --help`
      : "vulcania --help";

    console.error(`[Vulcania CLI] ${err.message}\nRun \`${help}\` for usage.`);
    process.exitCode = 2;
    return;
  }

  // Runtime failures already carry the [Vulcania CLI] prefix
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
