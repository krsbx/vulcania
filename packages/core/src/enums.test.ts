import { describe, expect, test } from "bun:test";
import { KeyCode, KeyModifiers, MouseButton } from "./enums.ts";

describe("core enums", () => {
  test("MouseButton maps SDL mouse button codes", () => {
    expect(MouseButton.None).toBe(0);
    expect(MouseButton.Left).toBe(1);
    expect(MouseButton.Middle).toBe(2);
    expect(MouseButton.Right).toBe(3);
    expect(MouseButton.Back).toBe(4);
    expect(MouseButton.Forward).toBe(5);
  });

  test("KeyModifiers uses distinct power-of-two bit flags", () => {
    expect(KeyModifiers.None).toBe(0);
    expect(KeyModifiers.Shift).toBe(1);
    expect(KeyModifiers.Control).toBe(2);
    expect(KeyModifiers.Meta).toBe(4);
    expect(KeyModifiers.Shift & KeyModifiers.Control).toBe(0);
    expect(KeyModifiers.Control & KeyModifiers.Meta).toBe(0);
    expect(KeyModifiers.Shift & KeyModifiers.Meta).toBe(0);
  });

  test("KeyCode re-export exposes standard navigation keys", () => {
    expect(typeof KeyCode.Tab).toBe("number");
    expect(typeof KeyCode.Enter).toBe("number");
    expect(typeof KeyCode.Space).toBe("number");
  });
});
