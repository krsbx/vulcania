import type { Path2D } from "../path2d/index.ts";
import type { Matrix2D } from "./matrix.ts";

export interface SvgStroke {
  /** Raw color string — the render side parses it. */
  color: string;
  /** User units (after % resolution against the viewBox). */
  width: number;
}

/** One drawable element: geometry in user units + its accumulated transform. */
export interface SvgItem {
  path: Path2D;
  /**
   * Accumulated `transform` matrix (element + ancestors). The render side
   * composes it with its own canvas transform before filling/stroking, so
   * arcs stay symbolic until tessellation.
   */
  matrix: Matrix2D;
  /** Raw fill color, or null for `fill="none"` / stroke-only shapes. */
  fill: string | null;
  stroke: SvgStroke | null;
  /** Product of all `opacity` / `fill-opacity` values down the tree. */
  opacity: number;
}

export interface SvgRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * A parsed minimal SVG document: the geometry side only. Colors stay raw
 * strings (the toolkit's parseColor owns them), transforms stay symbolic
 * matrices (the canvas applies them at fill time). Supported elements:
 * `path`, `rect`, `circle`, `ellipse`, `polygon`, `polyline`, `line`,
 * inside `<svg>` and `<g>` (transforms + presentation inheritance).
 * Unknown elements are skipped with their subtrees.
 */
export interface SvgScene {
  /** `width`/`height` attributes in px, when declared. */
  width: number | null;
  height: number | null;
  viewBox: SvgRect | null;
  items: SvgItem[];
}
