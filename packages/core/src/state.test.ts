import { describe, expect, test } from "bun:test";
import { StateStore } from "./state.ts";

describe("StateStore", () => {
  test("stateFor stores initial value once and returns existing thereafter", () => {
    const store = new StateStore();
    let calls = 0;
    const init = (): number => {
      calls++;
      return 42;
    };

    expect(store.stateFor({ stableId: 1, initial: init })).toBe(42);
    expect(store.stateFor({ stableId: 1, initial: 99 })).toBe(42);
    expect(calls).toBe(1);
    expect(store.version).toBe(0);
  });

  test("setState updates value and bumps version", () => {
    const store = new StateStore();
    store.stateFor({ stableId: 1, initial: "a" });
    store.setState({ stableId: 1, value: "b" });
    expect(store.stateFor({ stableId: 1, initial: "c" })).toBe("b");
    expect(store.version).toBe(1);
  });

  test("stateForByName and setStateByName share state by name", () => {
    const store = new StateStore();
    expect(store.stateForByName({ name: "group", initial: () => "opt1" })).toBe(
      "opt1"
    );
    expect(store.stateForByName({ name: "group", initial: "opt2" })).toBe(
      "opt1"
    );

    store.setStateByName({ name: "group", value: "opt3" });
    expect(store.stateForByName({ name: "group", initial: "opt4" })).toBe(
      "opt3"
    );
    expect(store.version).toBe(1);
  });

  test("destroy bumps version only when entry existed", () => {
    const store = new StateStore();
    store.destroy(999);
    expect(store.version).toBe(0);

    store.stateFor({ stableId: 1, initial: "x" });
    store.destroy(1);
    expect(store.version).toBe(1);
    expect(store.stateFor({ stableId: 1, initial: "y" })).toBe("y");
  });

  test("destroyByName bumps version only when entry existed", () => {
    const store = new StateStore();
    store.destroyByName("missing");
    expect(store.version).toBe(0);

    store.stateForByName({ name: "k", initial: 1 });
    store.destroyByName("k");
    expect(store.version).toBe(1);
    expect(store.stateForByName({ name: "k", initial: 2 })).toBe(2);
  });

  test("clear removes both id and named entries", () => {
    const store = new StateStore();
    store.stateFor({ stableId: 1, initial: "a" });
    store.stateForByName({ name: "n", initial: "b" });
    store.clear();
    expect(store.stateFor({ stableId: 1, initial: "newA" })).toBe("newA");
    expect(store.stateForByName({ name: "n", initial: "newB" })).toBe("newB");
  });
});
