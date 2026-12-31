import { type ReconcilableWidget, StateStore } from "@vulcania/core";
import { WidgetType } from "@vulcania/layout";
import { describe, expect, test } from "bun:test";
import { Reconciler } from "./reconciler.ts";

function makeWidget(
  type: WidgetType,
  overrides: Partial<ReconcilableWidget> = {}
): ReconcilableWidget {
  return {
    type,
    props: {},
    ...overrides,
  };
}

describe("Reconciler", () => {
  test("changed flag tracks reference identity short-circuit", () => {
    const reconciler = new Reconciler(new StateStore());
    const tree = makeWidget(WidgetType.View);

    reconciler.reconcile(tree);
    expect(reconciler.changed).toBe(true);

    reconciler.reconcile(tree);
    expect(reconciler.changed).toBe(false);

    reconciler.reconcile(makeWidget(WidgetType.View));
    expect(reconciler.changed).toBe(true);
  });

  test("getStableId returns _virtualStableId or 0 for unknown widgets", () => {
    const reconciler = new Reconciler(new StateStore());
    const unknown = makeWidget(WidgetType.Label);
    const virtual = makeWidget(WidgetType.Label, { _virtualStableId: 4242 });

    expect(reconciler.getStableId(unknown)).toBe(0);
    expect(reconciler.getStableId(virtual)).toBe(4242);
  });

  test("reset clears previous tree and restarts stableId sequence at 1", () => {
    const reconciler = new Reconciler(new StateStore());
    const first = reconciler.reconcile(makeWidget(WidgetType.View));
    expect(first.stableId).toBe(1);

    reconciler.reconcile(makeWidget(WidgetType.Button));
    reconciler.reset();
    expect(reconciler.changed).toBe(false);

    const afterReset = reconciler.reconcile(makeWidget(WidgetType.View));
    expect(afterReset.stableId).toBe(1);
  });

  test("onUpdate fires with widget, stableId, and prev on same-type rebuild", () => {
    const reconciler = new Reconciler(new StateStore());
    const prev = makeWidget(WidgetType.Label);
    reconciler.reconcile(prev);

    let seen:
      | {
          widget: ReconcilableWidget;
          stableId: number;
          prev: ReconcilableWidget;
        }
      | undefined;
    const next = makeWidget(WidgetType.Label, {
      onUpdate: (payload) => {
        seen = payload;
      },
    });
    const node = reconciler.reconcile(next);

    expect(seen).toEqual({ widget: next, stableId: node.stableId, prev });
  });

  test("type mismatch unmounts previous, destroys state, and mounts new id", () => {
    const store = new StateStore();
    const reconciler = new Reconciler(store);
    let unmountedId = -1;
    let mountedId = -1;

    const first = reconciler.reconcile(
      makeWidget(WidgetType.View, {
        onUnmount: (p) => {
          unmountedId = p.stableId;
        },
      })
    );
    store.setState({ stableId: first.stableId, value: "saved" });

    const second = reconciler.reconcile(
      makeWidget(WidgetType.Button, {
        onMount: (p) => {
          mountedId = p.stableId;
        },
      })
    );

    expect(unmountedId).toBe(first.stableId);
    expect(mountedId).toBe(second.stableId);
    expect(second.stableId).not.toBe(first.stableId);
    expect(store.stateFor({ stableId: first.stableId, initial: "empty" })).toBe(
      "empty"
    );
  });

  test("dropped keyed and unkeyed children unmount", () => {
    const reconciler = new Reconciler(new StateStore());
    const unmounted: string[] = [];

    reconciler.reconcile(
      makeWidget(WidgetType.View, {
        children: [
          makeWidget(WidgetType.Label, {
            key: "a",
            onUnmount: () => {
              unmounted.push("key:a");
            },
          }),
          makeWidget(WidgetType.Label, {
            onUnmount: () => {
              unmounted.push("unkeyed:0");
            },
          }),
          makeWidget(WidgetType.Label, {
            onUnmount: () => {
              unmounted.push("unkeyed:1");
            },
          }),
        ],
      })
    );

    reconciler.reconcile(
      makeWidget(WidgetType.View, {
        children: [makeWidget(WidgetType.Label)],
      })
    );

    expect(unmounted).toEqual(["key:a", "unkeyed:1"]);
  });

  test("unmounting a parent recursively unmounts its children", () => {
    const reconciler = new Reconciler(new StateStore());
    const unmounted: string[] = [];

    reconciler.reconcile(
      makeWidget(WidgetType.View, {
        children: [
          makeWidget(WidgetType.View, {
            onUnmount: () => {
              unmounted.push("parent");
            },
            children: [
              makeWidget(WidgetType.Label, {
                onUnmount: () => {
                  unmounted.push("child");
                },
              }),
            ],
          }),
        ],
      })
    );

    reconciler.reconcile(makeWidget(WidgetType.View, { children: [] }));
    expect(unmounted).toEqual(["parent", "child"]);
  });
});
