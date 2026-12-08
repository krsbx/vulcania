import { earclip } from "../earclip/index.ts";
import type { Path2D } from "../path2d/index.ts";
import type {
  PathCommand,
  Polygon,
  Polyline,
  TessellateOptions,
  TriangleList,
} from "../types.ts";
import { Path2DContour } from "./contour.ts";
import { fanTriangulate, isConvex } from "./utils.ts";

/**
 * Flatten a path and triangulate its fill region: convex hole-free
 * contours fan from their first vertex, everything else goes through
 * ear clipping (holes bridged). Returns a flat triangle soup.
 */
export function tessellatePath(
  path: Path2D | { readonly commands: readonly PathCommand[] },
  options: TessellateOptions | null = null
): TriangleList {
  const tolerance = options?.tolerance ?? 0.5;

  const contours = new Path2DContour(path.commands, tolerance)
    .flatten()
    .group();
  const groups = contours.groups;

  const positions: number[] = [];

  for (const group of groups) {
    if (group.holes.length === 0 && isConvex(group.outer)) {
      fanTriangulate(group.outer, positions);
    } else {
      const polygon: Polygon = {
        outer: group.outer,
        holes: group.holes,
      };

      positions.push(...earclip(polygon));
    }
  }

  return {
    positions,
    vertexCount: positions.length / 2,
  };
}

/**
 * Flatten a path into polyline contours with open/closed state — the
 * stroke-side analog of {@link tessellatePath}. Curves are converted to
 * line segments within `tolerance` pixels of deviation. Each `closePath`
 * marks its contour as closed; unclosed contours retain their endpoints
 * (butt caps on stroke).
 */
export function flattenPath(
  path: Path2D,
  tolerance: number = 0.5
): readonly Polyline[] {
  return new Path2DContour(path.commands, tolerance).flatten().polylines;
}
