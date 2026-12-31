import { describe, expect, test } from "bun:test";
import { EarclipLinkedList } from "./list.ts";

describe("EarclipLinkedList", () => {
  test("throws when constructed with empty coordinates", () => {
    expect(() => new EarclipLinkedList([])).toThrow(/No coordinates/);
  });

  test("counts, computes signedArea, and reverses ring in place", () => {
    const list = new EarclipLinkedList([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
      { x: 0, y: 10 },
    ]);

    expect(list.count()).toBe(4);
    expect(list.signedArea()).toBe(200);

    list.reverse();
    expect(list.signedArea()).toBe(-200);
  });

  test("clipEars emits nothing for fewer than 3 vertices", () => {
    const list = new EarclipLinkedList([
      { x: 0, y: 0 },
      { x: 5, y: 5 },
    ]);
    const out: number[] = [];
    list.clipEars(out);
    expect(out).toEqual([]);
  });

  test("bridgeHole splices a hole reusing an outer vertex hit", () => {
    const outer = new EarclipLinkedList([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 5 },
      { x: 10, y: 10 },
      { x: 0, y: 10 },
    ]);
    const hole = new EarclipLinkedList([
      { x: 2, y: 3 },
      { x: 2, y: 7 },
      { x: 6, y: 5 },
    ]);

    const before = outer.count();
    outer.bridgeHole(hole);
    expect(outer.count()).toBe(before + 5);
  });

  test("bridgeHole splits outer edge when ray hits interior of edge", () => {
    const outer = new EarclipLinkedList([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
      { x: 0, y: 10 },
    ]);
    const hole = new EarclipLinkedList([
      { x: 2, y: 3 },
      { x: 2, y: 7 },
      { x: 6, y: 5 },
    ]);

    const before = outer.count();
    outer.bridgeHole(hole);
    // Adds 1 split vertex M + 2 duplicates (Mdup, Hdup) + 3 hole vertices
    expect(outer.count()).toBe(before + 6);
  });

  test("bridgeHole reuses edgeA when ray hits start vertex of edge", () => {
    const outer = new EarclipLinkedList([
      { x: 10, y: 5 },
      { x: 10, y: 10 },
      { x: 0, y: 10 },
      { x: 0, y: 0 },
      { x: 10, y: 0 },
    ]);
    const hole = new EarclipLinkedList([
      { x: 2, y: 3 },
      { x: 2, y: 7 },
      { x: 6, y: 5 },
    ]);

    const before = outer.count();
    outer.bridgeHole(hole);
    expect(outer.count()).toBe(before + 5);
  });
});
