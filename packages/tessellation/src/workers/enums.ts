export const TessellationWorkerOp = {
  TessellatePath: "tessellatePath",
  ParseSvgDocument: "parseSvgDocument",
} as const;

export type TessellationWorkerOp =
  (typeof TessellationWorkerOp)[keyof typeof TessellationWorkerOp];
