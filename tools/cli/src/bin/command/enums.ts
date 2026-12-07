export const OptionType = {
  String: "string",
  Boolean: "boolean",
  Number: "number",
} as const;

export type OptionType = (typeof OptionType)[keyof typeof OptionType];
