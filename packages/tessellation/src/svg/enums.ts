/** The SVG `transform` attribute's function vocabulary. */
export const SvgTransformType = {
  Translate: "translate",
  Rotate: "rotate",
  Scale: "scale",
  Matrix: "matrix",
  SkewX: "skewX",
  SkewY: "skewY",
} as const;

export type SvgTransformType =
  (typeof SvgTransformType)[keyof typeof SvgTransformType];
