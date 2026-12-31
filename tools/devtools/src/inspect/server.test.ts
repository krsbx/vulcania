import { type InteractionStates, StateStore } from "@vulcania/core";
import type { LayoutNode } from "@vulcania/layout";
import { afterAll, describe, expect, spyOn, test } from "bun:test";
import { inspect, type InspectHandle } from "./server.ts";
import type { InspectableApp, InspectableWindow } from "./types.ts";

const IDLE_STATES: InteractionStates = {
  hovered: false,
  focused: false,
  pressed: false,
  checked: false,
  disabled: false,
};

function node(
  stableId: number,
  overrides: Partial<LayoutNode> = {}
): LayoutNode {
  return {
    x: 0,
    y: 0,
    width: 100,
    height: 20,
    stableId,
    widget: {
      type: "View",
      props: {},
      style: { backgroundColor: "#16213e" },
    },
    children: [],
    screenX: 10,
    screenY: 20,
    ...overrides,
  } as LayoutNode;
}

function label(text: string, stableId: number): LayoutNode {
  return node(stableId, {
    widget: {
      type: "Label",
      props: { text, font: "default" },
      style: {},
    },
  });
}

function fakeWindow(
  overrides: Partial<InspectableWindow> = {}
): InspectableWindow {
  const layoutIndex = new Map<number, LayoutNode>();
  return {
    id: 1,
    title: "Test window",
    root: null,
    layoutIndex,
    renderer: { stats: { drawCalls: 12, vertices: 480 } },
    font: { cacheSize: 7 },
    paintOverlay: null,
    pointer: { statesOf: () => ({ ...IDLE_STATES }) },
    focus: { statesOf: () => ({ focused: false }) },
    stateStore: new StateStore(),
    ...overrides,
  };
}

function fakeApp(windows: InspectableWindow[]): InspectableApp {
  return { frames: 42, all: windows };
}

async function readEvents(
  body: ReadableStream<Uint8Array>,
  count: number
): Promise<Array<{ event: string; data: unknown }>> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  const events: Array<{ event: string; data: unknown }> = [];

  const deadline = new Promise<never>((_, reject) =>
    setTimeout(() => reject(new Error("SSE read timed out")), 2_000)
  );

  while (events.length < count) {
    const result = await Promise.race([reader.read(), deadline]);
    buffer += decoder.decode(result.value, { stream: true });
    let boundary = buffer.indexOf("\n\n");
    while (boundary !== -1) {
      const chunk = buffer.slice(0, boundary);
      buffer = buffer.slice(boundary + 2);
      const data = /^data: (.+)$/m.exec(chunk)?.[1];
      if (data !== undefined) {
        const event = /^event: (.+)$/m.exec(chunk)?.[1] ?? "message";
        events.push({ event, data: JSON.parse(data) });
      }
      boundary = buffer.indexOf("\n\n");
    }
  }
  return events;
}

describe("inspect", () => {
  const handles: InspectHandle[] = [];
  afterAll(async () => {
    for (const handle of handles) await handle.close();
  });

  function start(app: InspectableApp): InspectHandle {
    const handle = inspect(app, {
      port: 0,
      host: "127.0.0.1",
      frameIntervalMs: 20,
      treeIntervalMs: 30,
    });
    handles.push(handle);
    return handle;
  }

  test("SSE streams frame stats and tree snapshots", async () => {
    const root = node(5, { children: [label("hello", 6)] });
    const win = fakeWindow({ root });
    win.layoutIndex.set(5, root);

    const handle = start(fakeApp([win]));
    await handle.ready;

    const res = await fetch(`http://127.0.0.1:${handle.port}/events`);
    expect(res.headers.get("content-type")).toBe("text/event-stream");

    const events = await readEvents(res.body!, 2);
    const frame = events.find((e) => e.event === "frame");
    const tree = events.find((e) => e.event === "tree");
    expect(frame).toBeDefined();
    expect(tree).toBeDefined();

    const frameData = frame!.data as {
      frame: number;
      windows: Array<{
        windowId: number;
        drawCalls: number;
        fontCache: number;
      }>;
    };
    expect(frameData.frame).toBe(42);
    expect(frameData.windows[0]).toMatchObject({
      windowId: 1,
      drawCalls: 12,
      fontCache: 7,
    });

    const treeData = tree!.data as {
      windows: Array<{
        root: { stableId: number; children: Array<{ text?: string }> };
      }>;
    };
    expect(treeData.windows[0]!.root!.stableId).toBe(5);
    expect(treeData.windows[0]!.root!.children[0]!.text).toBe("hello");
  });

  test("POST /select arms the overlay; POST /clear disarms it", async () => {
    const win = fakeWindow();
    win.layoutIndex.set(9, node(9));
    const handle = start(fakeApp([win]));
    await handle.ready;

    const selected = await fetch(`http://127.0.0.1:${handle.port}/select`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ windowId: 1, stableId: 9 }),
    });
    expect(selected.ok).toBe(true);
    expect(win.paintOverlay).toBeFunction();

    const ops: Array<{ x: number; y: number; w: number; h: number }> = [];
    win.paintOverlay!(
      {
        fillRect: (op: { x: number; y: number; w: number; h: number }) => {
          ops.push(op);
        },
      } as never,
      { layoutIndex: win.layoutIndex }
    );
    expect(ops).toHaveLength(4);

    const cleared = await fetch(`http://127.0.0.1:${handle.port}/clear`, {
      method: "POST",
    });
    expect(cleared.ok).toBe(true);
    expect(win.paintOverlay).toBeNull();
  });

  test("POST /select returns 400 when windowId or stableId is missing", async () => {
    const handle = start(fakeApp([fakeWindow()]));
    const port = await handle.ready;
    const res = await fetch(`http://127.0.0.1:${port}/select`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ windowId: "bad" }),
    });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({
      ok: false,
      error: "windowId and stableId are required numbers",
    });
  });

  test("POST /select returns 404 when window does not exist", async () => {
    const handle = start(fakeApp([fakeWindow()]));
    const port = await handle.ready;
    const res = await fetch(`http://127.0.0.1:${port}/select`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ windowId: 999, stableId: 1 }),
    });
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({
      ok: false,
      error: "no such window",
    });
  });

  test("GET /api/node folds states the same way paint does", async () => {
    const win = fakeWindow({
      focus: { statesOf: () => ({ focused: true }) },
    });
    win.layoutIndex.set(
      3,
      node(3, {
        widget: {
          type: "Checkbox",
          props: { checked: true },
          style: { backgroundColor: "#e94560" },
        },
      })
    );
    const handle = start(fakeApp([win]));
    await handle.ready;

    const res = await fetch(
      `http://127.0.0.1:${handle.port}/api/node?windowId=1&stableId=3`
    );
    expect(res.ok).toBe(true);
    const detail = (await res.json()) as {
      states: InteractionStates;
      style: Record<string, unknown>;
    };
    expect(detail.states.checked).toBe(true);
    expect(detail.states.focused).toBe(true);
    expect(detail.states.hovered).toBe(false);
    expect(detail.style["backgroundColor"]).toBeDefined();

    const missing = await fetch(
      `http://127.0.0.1:${handle.port}/api/node?windowId=1&stableId=999`
    );
    expect(missing.status).toBe(404);
  });

  test("selects ./workers/workers.js branch when import.meta.url does not end with .ts", async () => {
    const endsWithSpy = spyOn(String.prototype, "endsWith").mockImplementation(
      function (this: string, suffix: string): boolean {
        if (suffix === ".ts" && this.includes("server.ts")) return false;
        return String.prototype.slice.call(this, -suffix.length) === suffix;
      }
    );
    try {
      const handle = inspect(fakeApp([fakeWindow()]), {
        port: 0,
        host: "127.0.0.1",
      });
      // Close immediately so no missing-module error hangs the test runner.
      await handle.close();
    } finally {
      endsWithSpy.mockRestore();
    }
  });
});
