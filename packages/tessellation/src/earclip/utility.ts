import type { Coordinate2D } from "@vulcania/layout";

/** Twice the signed area of triangle abc (positive = CCW). */
export function triArea(
  a: Coordinate2D,
  b: Coordinate2D,
  c: Coordinate2D
): number {
  return (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y);
}

/** Whether p lies inside triangle abc (assumes abc is CCW). */
export function pointInTriangle(
  p: Coordinate2D,
  a: Coordinate2D,
  b: Coordinate2D,
  c: Coordinate2D
): boolean {
  return (
    triArea(a, b, p) >= 0 && triArea(b, c, p) >= 0 && triArea(c, a, p) >= 0
  );
}
