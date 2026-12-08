import { parseArgs } from "node:util";
import { OptionType } from "./enums.ts";
import { UsageError } from "./error.ts";
import { formatCommandHelp } from "./formatter.ts";
import type { Command, CommandOption, OptionValues } from "./types.ts";

export async function runCommand(
  command: Command,
  args: string[]
): Promise<void> {
  const options = Object.fromEntries(
    Object.entries(command.options).map(([name, option]) => [
      name,
      {
        type:
          option.type === OptionType.Number
            ? "string"
            : (option.type ?? OptionType.String),
        // parseArgs rejects `short: undefined`, so only set it when given
        ...(option.short !== undefined && { short: option.short }),
      },
    ])
  );

  let values: Record<string, string | boolean | number | undefined>;

  try {
    ({ values } = parseArgs({
      args,
      options: { ...options, help: { type: "boolean", short: "h" } },
      strict: true,
      allowPositionals: false,
    }));
  } catch (err) {
    // Unknown flag, missing value, stray positional, …
    throw new UsageError(
      err instanceof Error ? err.message : String(err),
      command.name
    );
  }

  if (values.help) {
    console.log(formatCommandHelp(command));
    return;
  }

  for (const [name, option] of Object.entries(command.options)) {
    const value = values[name];

    if (
      option.choices &&
      typeof value === "string" &&
      !option.choices.includes(value)
    ) {
      throw new UsageError(
        `Invalid --${name} "${value}". Expected one of: ${option.choices.join(", ")}`,
        command.name
      );
    }

    if (option.type === OptionType.Number && value) {
      if (!Number.isFinite(Number(value))) {
        throw new UsageError(
          `Invalid --${name} "${value}". Expected number`,
          command.name
        );
      }

      values[name] = Number(values[name]);
    }
  }

  // Every option is a string; choices were validated just above
  await command.run(values as OptionValues<Record<string, CommandOption>>);
}
