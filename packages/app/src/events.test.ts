import { EventType, Scancode, SdlDefines } from "@vulcania/bindings";
import { KeyModifiers } from "@vulcania/core";
import { KeyboardInputKind, PointerInputKind } from "@vulcania/interactions";
import { ptr } from "bun:ffi";
import { describe, expect, test } from "bun:test";
import { EventDecoder } from "./events.ts";

function makeQueue(
  decoder: EventDecoder,
  writers: ReadonlyArray<(view: DataView) => void>
): () => boolean {
  let index = 0;
  const view = new DataView(
    decoder.data.buffer,
    decoder.data.byteOffset,
    decoder.data.byteLength
  );
  return (): boolean => {
    if (index >= writers.length) return false;
    decoder.data.fill(0);
    writers[index++]!(view);
    return true;
  };
}

describe("EventDecoder", () => {
  test("exposes 256-byte raw buffer and returns empty result when no events polled", () => {
    const decoder = new EventDecoder();
    expect(decoder.data).toBeInstanceOf(Uint8Array);
    expect(decoder.data.byteLength).toBe(256);

    const decoded = decoder.decode(() => false);
    expect(decoded).toEqual({
      quit: false,
      escape: false,
      closeRequests: [],
      pointerEvents: [],
      keyboardEvents: [],
      wheelEvents: [],
    });
  });

  test("decodes SDL_EVENT_QUIT and SDL_EVENT_WINDOW_CLOSE_REQUESTED", () => {
    const decoder = new EventDecoder();
    const decoded = decoder.decode(
      makeQueue(decoder, [
        (v) => {
          v.setUint32(0, EventType.SDL_EVENT_QUIT, true);
        },
        (v) => {
          v.setUint32(0, EventType.SDL_EVENT_WINDOW_CLOSE_REQUESTED, true);
          v.setUint32(16, 7, true);
        },
      ])
    );

    expect(decoded.quit).toBe(true);
    expect(decoded.closeRequests).toEqual([{ windowId: 7 }]);
  });

  test("decodes key down/up with escape flag, collapsed modifiers, and repeat", () => {
    const decoder = new EventDecoder();
    const decoded = decoder.decode(
      makeQueue(decoder, [
        (v) => {
          v.setUint32(0, EventType.SDL_EVENT_KEY_DOWN, true);
          v.setUint32(16, 2, true);
          v.setUint32(24, Scancode.SDL_SCANCODE_ESCAPE, true);
          v.setUint32(28, 27, true);
          v.setUint32(
            32,
            SdlDefines.SDL_KMOD_LSHIFT |
              SdlDefines.SDL_KMOD_RCTRL |
              SdlDefines.SDL_KMOD_LGUI,
            true
          );
          v.setUint8(39, 1);
        },
        (v) => {
          v.setUint32(0, EventType.SDL_EVENT_KEY_UP, true);
          v.setUint32(16, 2, true);
          v.setUint32(24, Scancode.SDL_SCANCODE_ESCAPE, true);
          v.setUint32(28, 27, true);
          v.setUint32(32, 0, true);
          v.setUint8(39, 0);
        },
      ])
    );

    expect(decoded.escape).toBe(true);
    expect(decoded.keyboardEvents).toEqual([
      {
        kind: KeyboardInputKind.KeyDown,
        key: 27,
        modifiers: (KeyModifiers.Shift |
          KeyModifiers.Control |
          KeyModifiers.Meta) as KeyModifiers,
        repeat: true,
        windowId: 2,
      },
      {
        kind: KeyboardInputKind.KeyUp,
        key: 27,
        modifiers: 0,
        repeat: false,
        windowId: 2,
      },
    ]);
  });

  test("decodes SDL_EVENT_TEXT_INPUT and skips empty C strings", () => {
    const decoder = new EventDecoder();
    const textBuf = Buffer.from("abc\0", "utf8");
    const emptyBuf = Buffer.from("\0", "utf8");

    const decoded = decoder.decode(
      makeQueue(decoder, [
        (v) => {
          v.setUint32(0, EventType.SDL_EVENT_TEXT_INPUT, true);
          v.setUint32(16, 5, true);
          v.setBigUint64(24, BigInt(ptr(textBuf)), true);
        },
        (v) => {
          v.setUint32(0, EventType.SDL_EVENT_TEXT_INPUT, true);
          v.setUint32(16, 5, true);
          v.setBigUint64(24, BigInt(ptr(emptyBuf)), true);
        },
      ])
    );

    expect(decoded.keyboardEvents).toEqual([
      {
        kind: KeyboardInputKind.Char,
        key: 0,
        text: "abc",
        modifiers: 0,
        windowId: 5,
      },
    ]);
  });

  test("decodes wheel, mouse motion, and mouse button events (ignoring button 0)", () => {
    const decoder = new EventDecoder();
    const decoded = decoder.decode(
      makeQueue(decoder, [
        (v) => {
          v.setUint32(0, EventType.SDL_EVENT_MOUSE_WHEEL, true);
          v.setUint32(16, 3, true);
          v.setFloat32(24, 1.5, true);
          v.setFloat32(28, -2.5, true);
          v.setFloat32(36, 100, true);
          v.setFloat32(40, 200, true);
        },
        (v) => {
          v.setUint32(0, EventType.SDL_EVENT_MOUSE_MOTION, true);
          v.setUint32(16, 3, true);
          v.setFloat32(28, 12.5, true);
          v.setFloat32(32, 34.5, true);
        },
        (v) => {
          v.setUint32(0, EventType.SDL_EVENT_MOUSE_BUTTON_DOWN, true);
          v.setUint32(16, 3, true);
          v.setUint8(24, 1);
          v.setFloat32(28, 50, true);
          v.setFloat32(32, 60, true);
        },
        (v) => {
          v.setUint32(0, EventType.SDL_EVENT_MOUSE_BUTTON_UP, true);
          v.setUint32(16, 3, true);
          v.setUint8(24, 1);
          v.setFloat32(28, 51, true);
          v.setFloat32(32, 61, true);
        },
        (v) => {
          v.setUint32(0, EventType.SDL_EVENT_MOUSE_BUTTON_DOWN, true);
          v.setUint32(16, 3, true);
          v.setUint8(24, 0);
        },
      ])
    );

    expect(decoded.wheelEvents).toEqual([
      {
        scrollX: 1.5,
        scrollY: -2.5,
        mouseX: 100,
        mouseY: 200,
        windowId: 3,
      },
    ]);
    expect(decoded.pointerEvents).toEqual([
      { kind: PointerInputKind.Move, x: 12.5, y: 34.5, windowId: 3 },
      {
        kind: PointerInputKind.Down,
        x: 50,
        y: 60,
        button: 1,
        windowId: 3,
      },
      {
        kind: PointerInputKind.Up,
        x: 51,
        y: 61,
        button: 1,
        windowId: 3,
      },
    ]);
  });
});
