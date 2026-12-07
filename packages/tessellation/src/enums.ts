/** Path command kinds — the discriminant of {@link PathCommand}. */
export const PathCommandType = {
  Move: "move",
  Line: "line",
  Quadratic: "quadratic",
  Cubic: "cubic",
  Arc: "arc",
  Close: "close",
} as const;

export type PathCommandType =
  (typeof PathCommandType)[keyof typeof PathCommandType];
