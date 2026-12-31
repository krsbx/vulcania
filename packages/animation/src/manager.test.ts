import { AnimatableProperty, EasingName } from "@vulcania/layout";
import { describe, expect, test } from "bun:test";
import { AnimationManager } from "./manager.ts";

describe("AnimationManager edge cases", () => {
  test("time getter reflects tick value", () => {
    const m = new AnimationManager();
    expect(m.time).toBe(0);
    m.tick(420);
    expect(m.time).toBe(420);
  });

  test("array of transition configs animates only listed properties", () => {
    const m = new AnimationManager();
    m.tick(0);
    const config = [
      {
        property: AnimatableProperty.Opacity,
        duration: 100,
        easing: EasingName.Linear,
      },
    ];
    m.applyOverlay(1, { opacity: 0, backgroundColor: "#000000" }, config);
    m.applyOverlay(1, { opacity: 1, backgroundColor: "#ffffff" }, config);

    m.tick(50);
    const out = m.applyOverlay(
      1,
      { opacity: 1, backgroundColor: "#ffffff" },
      config
    );
    expect(out.opacity).toBeCloseTo(0.5, 5);
    expect(out.backgroundColor).toBe("#ffffff");
  });

  test("undefined target property is skipped without error", () => {
    const m = new AnimationManager();
    m.tick(0);
    const resolved = {};
    expect(
      m.applyOverlay(1, resolved, {
        property: AnimatableProperty.Opacity,
        duration: 100,
      })
    ).toBe(resolved);
  });

  test("destroy clears subKey entries matching stableId prefix only", () => {
    const m = new AnimationManager();
    m.tick(0);
    m.applyOverlay(
      1,
      { opacity: 0 },
      { duration: 100, easing: EasingName.Linear },
      "a"
    );
    m.applyOverlay(
      10,
      { opacity: 0 },
      { duration: 100, easing: EasingName.Linear }
    );

    m.destroy(1);
    m.tick(50);

    // stableId 1:a was destroyed → next sighting snaps
    const snapped = { opacity: 1 };
    expect(
      m.applyOverlay(
        1,
        snapped,
        { duration: 100, easing: EasingName.Linear },
        "a"
      )
    ).toBe(snapped);

    // stableId 10 must NOT be destroyed by destroy(1)
    m.applyOverlay(
      10,
      { opacity: 1 },
      { duration: 100, easing: EasingName.Linear }
    );
    m.tick(100);
    const stillAnimating = m.applyOverlay(
      10,
      { opacity: 1 },
      { duration: 100, easing: EasingName.Linear }
    );
    expect(stillAnimating.opacity).toBeCloseTo(0.5, 5);
  });

  test("cull deletes strictly-expired active transitions", () => {
    const m = new AnimationManager();
    m.tick(0);
    m.applyOverlay(
      1,
      { opacity: 0 },
      { duration: 100, easing: EasingName.Linear }
    );
    // Change value to create an active transition at startTime=0, duration=100
    m.applyOverlay(
      1,
      { opacity: 1 },
      { duration: 100, easing: EasingName.Linear }
    );

    // Strictly past duration (> 1) triggers cull deletion of the active entry
    m.tick(150);

    // Since cull removed the active entry while lastValue remained 0,
    // the next applyOverlay restarts a fresh transition from 0 at t=150.
    const restarted = m.applyOverlay(
      1,
      { opacity: 1 },
      { duration: 100, easing: EasingName.Linear }
    );
    expect(restarted.opacity).toBe(0);
    m.tick(200);
    expect(
      m.applyOverlay(
        1,
        { opacity: 1 },
        { duration: 100, easing: EasingName.Linear }
      ).opacity
    ).toBeCloseTo(0.5, 5);
  });

  test("cull safety cap clears state when active entries exceed 1000", () => {
    const m = new AnimationManager();
    m.tick(0);
    for (let i = 1; i <= 1001; i++) {
      m.applyOverlay(i, { opacity: 0 }, { duration: 100 });
    }
    m.tick(50);

    // After cull clears both maps, a changed value snaps instead of animating.
    const resolved = { opacity: 1 };
    expect(m.applyOverlay(1, resolved, { duration: 100 })).toBe(resolved);
  });

  test("sameValue skips unchanged values, normalizes colors, and handles type mismatch", () => {
    const m = new AnimationManager();
    m.tick(0);
    const config = { duration: 100, easing: EasingName.Linear };

    // First sighting snaps
    m.applyOverlay(1, { opacity: 0.5, backgroundColor: "#ffffff" }, config);
    // Exact same numeric value + normalized hex color match both hit sameValue true
    const sameResolved = { opacity: 0.5, backgroundColor: "#ffffffff" };
    expect(m.applyOverlay(1, sameResolved, config)).toBe(sameResolved);

    // Completing a transition at exactly raw === 1 deletes the active entry in applyOverlay
    m.applyOverlay(1, { opacity: 1 }, config);
    m.tick(100);
    const settled = m.applyOverlay(1, { opacity: 1 }, config);
    expect(settled.opacity).toBe(1);

    // Comparing string vs number hits sameValue's false branch
    const mismatchTarget = { backgroundColor: 123 as unknown as string };
    m.applyOverlay(1, mismatchTarget, config);
  });
});
