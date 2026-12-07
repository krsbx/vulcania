export interface CommandOption {
  short?: string;
  /** Placeholder shown in `--help`, e.g. `PATH` */
  argument?: string;
  description: string;
  /** Allowed values; anything else is a usage error */
  choices?: readonly string[];
}

export type OptionValues<O extends Record<string, CommandOption>> = {
  [K in keyof O]?: O[K] extends { choices: readonly (infer C)[] } ? C : string;
};

export interface Command<
  O extends Record<string, CommandOption> = Record<string, CommandOption>,
> {
  name: string;
  summary: string;
  options: O;
  run(values: OptionValues<O>): Promise<void>;
}
