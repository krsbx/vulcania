import type { OptionType } from "./constant.ts";

export interface CommandOption {
  short?: string;
  /** Placeholder shown in `--help`, e.g. `PATH` */
  argument?: string;
  description: string;
  type?: OptionType;
  /** Allowed values; anything else is a usage error */
  choices?: readonly string[];
}

export type OptionValues<O extends Record<string, CommandOption>> = {
  [K in keyof O]?: O[K] extends { choices: readonly (infer C)[] }
    ? C
    : O[K]["type"] extends typeof OptionType.Boolean
      ? boolean
      : O[K]["type"] extends typeof OptionType.Number
        ? number
        : string;
};

export interface Command<
  O extends Record<string, CommandOption> = Record<string, CommandOption>,
> {
  name: string;
  summary: string;
  options: O;
  run(values: OptionValues<O>): Promise<void>;
}
