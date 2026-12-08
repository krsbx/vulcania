/** @vulcania/tessellation — vector geometry: Path2D, curves → triangles, SVG subset. Pure TypeScript. */
export { PathCommandType } from "./enums.ts";
export { earclip } from "./earclip/index.ts";
export { flattenArc, flattenCubic, flattenQuadratic } from "./flatten/index.ts";
export { Path2D } from "./path2d/index.ts";
export type {
  ArcOptions,
  ArcToOptions,
  BezierCurveToOptions,
  QuadraticCurveToOptions,
  RectOptions,
} from "./path2d/types.ts";
export { SvgTransformType } from "./svg/enums.ts";
export {
  applyMatrix,
  determinant,
  identityMatrix,
  multiplyMatrix,
  parseTransform,
  preservesCircularity,
} from "./svg/matrix.ts";
export type { Matrix2D } from "./svg/matrix.ts";
export { parseSvgDocument } from "./svg/parse-document.ts";
export { parseSvgPath } from "./svg/parse-path.ts";
export type { SvgItem, SvgRect, SvgScene, SvgStroke } from "./svg/types.ts";
export { Path2DContour } from "./tesselate/contour.ts";
export { flattenPath, tessellatePath } from "./tesselate/index.ts";
export {
  type AsyncTriangleList,
  parseSvgDocumentAsync,
  terminateTessellationWorker,
  TessellationWorkerOp,
  tessellatePathAsync,
} from "./workers/index.ts";
export type {
  ArcPathCommand,
  ClosePathCommand,
  CubicPathCommand,
  LinePathCommand,
  MovePathCommand,
  PathCommand,
  Polygon,
  Polyline,
  QuadraticPathCommand,
  TessellateOptions,
  TriangleList,
} from "./types.ts";
