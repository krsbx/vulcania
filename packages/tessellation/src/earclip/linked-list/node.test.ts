import { describe, expect, test } from "bun:test";
import { EarclipLinkedListNode } from "./node.ts";

describe("EarclipLinkedListNode", () => {
  test("computes cross, isConvex, isEar, and emits triangle positions", () => {
    const a = new EarclipLinkedListNode({ x: 0, y: 0 });
    const b = new EarclipLinkedListNode({ x: 10, y: 0 });
    const c = new EarclipLinkedListNode({ x: 0, y: 10 });
    a.next = b;
    b.prev = a;
    b.next = c;
    c.prev = b;
    c.next = a;
    a.prev = c;

    expect(b.cross).toBe(100);
    expect(b.isConvex).toBe(true);
    expect(b.isEar).toBe(true);

    const out: number[] = [];
    b.emit(out);
    expect(out).toEqual([0, 0, 10, 0, 0, 10]);
  });
});
