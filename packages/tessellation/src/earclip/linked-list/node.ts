import type { Coordinate2D } from "@vulcania/layout";
import { pointInTriangle } from "../utility.ts";

/**
 * One vertex of a ring being ear-clipped — a node of the circular
 * doubly-linked list in {@link EarclipLinkedList}.
 */
export class EarclipLinkedListNode {
  public value: Coordinate2D;
  public next: EarclipLinkedListNode;
  public prev: EarclipLinkedListNode;

  public constructor(value: Coordinate2D) {
    this.value = value;
    this.next = null!;
    this.prev = null!;
  }

  /** Twice the signed area of (prev, this, next) — positive = convex (CCW ring). */
  public get cross(): number {
    const { prev, next, value } = this;

    return (
      (value.x - prev.value.x) * (next.value.y - prev.value.y) -
      (value.y - prev.value.y) * (next.value.x - prev.value.x)
    );
  }

  public get isConvex(): boolean {
    return this.cross > 0;
  }

  /** No reflex vertex of the ring lies inside the ear triangle (prev, this, next). */
  public get isEar(): boolean {
    const a = this.prev.value;
    const b = this.value;
    const c = this.next.value;

    let p = this.next.next;

    while (p !== this.prev) {
      if (!p.isConvex && pointInTriangle(p.value, a, b, c)) {
        return false;
      }

      p = p.next;
    }

    return true;
  }

  /** Push the ear triangle (prev, this, next) as flat positions. */
  public emit(result: number[]): void {
    result.push(
      this.prev.value.x,
      this.prev.value.y,
      this.value.x,
      this.value.y,
      this.next.value.x,
      this.next.value.y
    );
  }
}
