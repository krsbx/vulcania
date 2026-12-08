import type { Coordinate2D } from "@vulcania/layout";
import { EarclipLinkedListNode } from "./node.ts";

/**
 * Circular doubly-linked ring of vertices, with the ear-clipping
 * machinery: winding normalization, hole bridging, and ear emission.
 */
export class EarclipLinkedList {
  public head: EarclipLinkedListNode;
  public tail: EarclipLinkedListNode;

  public constructor(coords: Coordinate2D[]) {
    if (!coords[0]) {
      throw new Error("No coordinates provided");
    }

    const start = new EarclipLinkedListNode(coords[0]);

    let prev = start;

    for (let i = 1; i < coords.length; i++) {
      const coord = coords[i];

      if (!coord) continue;

      const node = new EarclipLinkedListNode(coord);

      node.prev = prev;
      prev.next = node;
      prev = node;
    }

    prev.next = start;
    start.prev = prev;

    this.head = start;
    this.tail = prev;
  }

  public signedArea(start: EarclipLinkedListNode = this.head): number {
    let area = 0;

    const node = start;

    let p: EarclipLinkedListNode = start;

    do {
      area += p.value.x * p.next.value.y - p.value.y * p.next.value.x;

      p = p.next;
    } while (p && p !== node);

    return area;
  }

  /** Reverse the ring in place (prev ↔ next), keeping the same head. */
  public reverse(start: EarclipLinkedListNode = this.head): this {
    const node = start;

    let p: EarclipLinkedListNode = start;

    do {
      const tmp = p.next;
      p.next = p.prev;
      p.prev = tmp;
      p = tmp;
    } while (p && p !== node);

    return this;
  }

  public count(start: EarclipLinkedListNode = this.head): number {
    let count = 0;

    const node = start;
    let p: EarclipLinkedListNode = start;

    do {
      count++;
      p = p.next;
    } while (p && p !== node);

    return count;
  }

  /**
   * Splice a hole ring into the outer ring as one combined polygon:
   * rightmost hole vertex H casts a +x ray, the closest outer-edge hit
   * becomes (or splits into) bridge vertex M, and the hole is spliced in
   * behind duplicated M/H vertices so the walk visits hole and bridge
   * exactly once.
   */
  public bridgeHole(inner: EarclipLinkedList): void {
    // 1. Rightmost vertex of the hole (inner ring).
    let h: EarclipLinkedListNode = inner.head;
    let rightmost = h;
    h = h.next;

    while (h !== inner.head) {
      if (h.value.x > rightmost.value.x) rightmost = h;
      h = h.next;
    }

    const H = rightmost;

    // 2. Cast ray H → (+x). Find closest edge intersection on outer at y = H.y.
    let best: { node: EarclipLinkedListNode; x: number } | null = null;

    let m: EarclipLinkedListNode = this.head;
    do {
      const n = m.next;
      const yMin = Math.min(m.value.y, n.value.y);
      const yMax = Math.max(m.value.y, n.value.y);

      if (H.value.y < yMin || H.value.y > yMax || yMin === yMax) {
        m = n;
        continue;
      }

      const t = (H.value.y - m.value.y) / (n.value.y - m.value.y);
      const x = m.value.x + t * (n.value.x - m.value.x);
      if (x >= H.value.x && (!best || x < best.x)) {
        best = { node: m, x };
      }
      m = n;
    } while (m !== this.head);

    if (!best) return;

    // 3. Pick the bridge vertex — reuse an existing vertex or split the edge.
    let M: EarclipLinkedListNode;
    const { node: edgeA, x: hitX } = best;
    const edgeB = edgeA.next;

    if (hitX === edgeA.value.x && H.value.y === edgeA.value.y) {
      M = edgeA;
    } else if (hitX === edgeB.value.x && H.value.y === edgeB.value.y) {
      M = edgeB;
    } else {
      M = new EarclipLinkedListNode({ x: hitX, y: H.value.y });
      M.prev = edgeA;
      M.next = edgeB;
      edgeA.next = M;
      edgeB.prev = M;
    }

    // 4. Splice the hole ring in with duplicate bridge vertices.
    const Mn = M.next;
    const Hp = H.prev;

    const Mdup = new EarclipLinkedListNode({ x: M.value.x, y: M.value.y });
    const Hdup = new EarclipLinkedListNode({ x: H.value.x, y: H.value.y });

    M.next = H;
    H.prev = M;

    Hp.next = Hdup;
    Hdup.prev = Hp;
    Hdup.next = Mdup;
    Mdup.prev = Hdup;
    Mdup.next = Mn;
    Mn.prev = Mdup;
  }

  /** Clip ears until 3 vertices remain, emitting each ear as flat positions. */
  public clipEars(result: number[]): void {
    const count = this.count();

    if (count < 3) return;

    const maxIterations = count * count * 16;
    let remaining = count;
    let guard = 0;
    let advanced = false;

    let curr: EarclipLinkedListNode = this.head;
    let lapStart: EarclipLinkedListNode = this.head;

    while (remaining > 3 && guard < maxIterations) {
      guard++;

      const next = curr.next;

      if (curr.isConvex && curr.isEar) {
        curr.emit(result);
        curr.prev.next = curr.next;
        curr.next.prev = curr.prev;
        remaining--;
        advanced = true;

        // Advance lap sentinel if it was just clipped
        if (curr === lapStart) {
          lapStart = next;
        }
      }

      curr = next;

      if (curr === lapStart) {
        if (!advanced) break;
        advanced = false;
      }
    }

    if (remaining === 3) {
      curr.emit(result);
    }
  }
}
