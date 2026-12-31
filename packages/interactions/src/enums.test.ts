import { describe, expect, test } from "bun:test";
import { KeyboardInputKind, PointerInputKind } from "./enums.ts";

describe("interaction enums", () => {
  test("PointerInputKind values match event discriminants", () => {
    expect(PointerInputKind.Move).toBe("move");
    expect(PointerInputKind.Down).toBe("down");
    expect(PointerInputKind.Up).toBe("up");
  });

  test("KeyboardInputKind values match event discriminants", () => {
    expect(KeyboardInputKind.KeyDown).toBe("keydown");
    expect(KeyboardInputKind.KeyUp).toBe("keyup");
    expect(KeyboardInputKind.Char).toBe("char");
  });
});
