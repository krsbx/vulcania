import type { Coordinate2D } from "@vulcania/layout";
import type { PathCommandType } from "./constant.ts";

export interface MovePathCommand {
  type: typeof PathCommandType.Move;
  to: Coordinate2D;
}

export interface LinePathCommand {
  type: typeof PathCommandType.Line;
  to: Coordinate2D;
}

export interface QuadraticPathCommand {
  type: typeof PathCommandType.Quadratic;
  control: Coordinate2D;
  to: Coordinate2D;
}

export interface CubicPathCommand {
  type: typeof PathCommandType.Cubic;
  control1: Coordinate2D;
  control2: Coordinate2D;
  to: Coordinate2D;
}

export interface ArcPathCommand {
  type: typeof PathCommandType.Arc;
  center: Coordinate2D;
  radius: number;
  startAngle: number;
  endAngle: number;
  anticlockwise?: boolean;
}

export interface ClosePathCommand {
  type: typeof PathCommandType.Close;
}

export type PathCommand =
  | MovePathCommand
  | LinePathCommand
  | QuadraticPathCommand
  | CubicPathCommand
  | ArcPathCommand
  | ClosePathCommand;

/** Flat triangle soup: `[x, y, x, y, ...]`, three vertices per triangle. */
export interface TriangleList {
  positions: number[];
  vertexCount: number;
}

export interface TessellateOptions {
  /**
   * Max pixel deviation allowed when flattening curves. Default 0.5.
   *
   * There is no fill-rule option on purpose: winding is normalized
   * (outer CCW, holes CW) and holes are assigned by geometric
   * containment, which behaves like the nonzero rule. An explicit
   * evenodd mode would need a different tessellator.
   */
  tolerance?: number;
}

/** An outer ring with explicitly-known inner rings (holes). */
export interface Polygon {
  outer: Coordinate2D[];
  holes: Coordinate2D[][];
}

/**
 * A flattened polyline contour — the stroke-side analog of {@link Polygon}.
 * `closed` is true when the path emitted a `closePath` command for this
 * contour; open contours get butt caps at their endpoints.
 */
export interface Polyline {
  points: Coordinate2D[];
  closed: boolean;
}
