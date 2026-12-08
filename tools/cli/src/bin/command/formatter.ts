import { OptionType } from "./enums.ts";
import type { Command, CommandOption } from "./types.ts";

export function formatFlag(name: string, option: CommandOption): string {
  const short = option.short ? `-${option.short}, ` : "    ";

  // A boolean flag is given on its own: `--inspect`, not `--inspect VALUE`
  if (option.type === OptionType.Boolean) return `${short}--${name}`;

  const argument = option.choices
    ? `{${option.choices.join(",")}}`
    : (option.argument ?? "VALUE");

  return `${short}--${name} ${argument}`;
}

function formatRows(rows: [string, string][]): string {
  const width = Math.max(...rows.map(([left]) => left.length)) + 2;

  return rows
    .map(([left, right]) => `  ${left.padEnd(width)}${right}`)
    .join("\n");
}

export function formatCommandHelp(command: Command): string {
  const rows: [string, string][] = [
    ...Object.entries(command.options).map(
      ([name, option]): [string, string] => [
        formatFlag(name, option),
        option.description,
      ]
    ),
    ["-h, --help", "Show this help"],
  ];

  return [
    `Usage: vulcania ${command.name} [options]`,
    "",
    command.summary,
    "",
    "Options:",
    formatRows(rows),
  ].join("\n");
}

export function formatHelp(description: string, commands: Command[]): string {
  return [
    "Usage: vulcania <command> [options]",
    "",
    description,
    "",
    "Commands:",
    formatRows(commands.map((command) => [command.name, command.summary])),
    "",
    "Run `vulcania <command> --help` for a command's options.",
  ].join("\n");
}
