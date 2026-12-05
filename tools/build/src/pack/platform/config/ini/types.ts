export type IniJson<T extends Record<string, unknown>> = {
  [K in keyof T]: T[K];
};

export type Ini<T extends Record<string, unknown>> = IniJson<T> & {
  toJson(): string;
  toString(): string;
};
