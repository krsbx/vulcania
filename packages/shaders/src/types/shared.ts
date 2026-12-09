// Generates a union from 0 to N - 1
type Enumerate<
  N extends number,
  Acc extends number[] = [],
> = Acc["length"] extends N
  ? Acc[number]
  : Enumerate<N, [...Acc, Acc["length"]]>;

// Generates an inclusive union from F (From) to T (To)
export type IntRange<F extends number, T extends number> =
  Exclude<Enumerate<T>, Enumerate<F>> | T;
