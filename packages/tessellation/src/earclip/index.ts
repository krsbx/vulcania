import type { Polygon } from "../types.ts";
import { EarclipLinkedList } from "./linked-list/index.ts";

/**
 * Triangulate a polygon with holes by ear clipping: normalize winding
 * (outer CCW, holes CW), bridge each hole into the outer ring, then clip
 * ears. Returns a flat triangle soup `[x, y, x, y, ...]`.
 */
export function earclip(polygon: Polygon): number[] {
  if (polygon.outer.length < 3) return [];

  const outer = new EarclipLinkedList(polygon.outer);

  if (outer.signedArea() < 0) {
    outer.reverse();
  }

  for (const hole of polygon.holes) {
    if (hole.length < 3) continue;

    const inner = new EarclipLinkedList(hole);

    if (inner.signedArea() > 0) {
      inner.reverse();
    }

    outer.bridgeHole(inner);
  }

  const result: number[] = [];

  outer.clipEars(result);

  return result;
}
