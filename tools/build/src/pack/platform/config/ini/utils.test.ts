import { describe, expect, it } from "bun:test";
import { convertToIni } from "./utils.ts";

describe("convertToIni", () => {
  it("serializes top-level primitives, dates, and skips null/undefined/fn/symbol", () => {
    const date = new Date("2025-01-02T03:04:05.000Z");
    const result = convertToIni({
      str: "hello",
      leadingSpace: " padded",
      escaped: "a\\b\nc\td\re",
      boolTrue: true,
      boolFalse: false,
      num: 42,
      big: 99n,
      date,
      nil: null,
      undef: undefined,
      fn: () => "ignored",
      sym: Symbol("ignored"),
    });

    expect(result).toBe(
      [
        "str=hello",
        "leadingSpace=\\spadded",
        "escaped=a\\\\b\\nc\\td\\re",
        "boolTrue=true",
        "boolFalse=false",
        "num=42",
        "big=99",
        "date=2025-01-02T03:04:05.000Z",
      ].join("\n") + "\n"
    );
  });

  it("serializes arrays with semicolon delimiter and escapes semicolons", () => {
    const result = convertToIni({
      cats: ["Utility", "Game;Extra", null, undefined, () => {}],
      empty: [],
      onlySkipped: [null, undefined],
    });

    expect(result).toBe("cats=Utility;Game\\;Extra;\nempty=\nonlySkipped=\n");
  });

  it("falls back to String() for unrecognized object values via Object.create(null) or non-section", () => {
    // A boxed value isn't skipped; arrays and Date are already handled.
    // To hit the fallback line in formatValue, pass a function? No, skipped at top-level.
    // Inside an array, objects are not treated as sections so formatValue runs on them.
    const result = convertToIni({
      items: [{ toString: (): string => "custom;val" }],
    });

    expect(result).toBe("items=custom\\;val;\n");
  });

  it("serializes sections after top-level pairs and ignores nested sections", () => {
    const result = convertToIni({
      top: "value",
      "Desktop Entry": {
        Name: "App",
        Nested: { Ignored: "yes" },
      },
      EmptySection: {},
    });

    expect(result).toBe(
      "top=value\n\n[Desktop Entry]\nName=App\n\n[EmptySection]\n"
    );
  });

  it("omits leading blank line when there are no top-level pairs", () => {
    const result = convertToIni({
      Main: { Key: "Val" },
    });

    expect(result).toBe("[Main]\nKey=Val\n");
  });

  it("throws on invalid keys and section names", () => {
    expect(() => convertToIni({ "": "a" })).toThrow("Invalid INI key");
    expect(() => convertToIni({ "a=b": "a" })).toThrow("Invalid INI key");
    expect(() => convertToIni({ "a\nb": "a" })).toThrow("Invalid INI key");
    expect(() => convertToIni({ "a\rb": "a" })).toThrow("Invalid INI key");
    expect(() => convertToIni({ "[bad": "a" })).toThrow("Invalid INI key");

    expect(() => convertToIni({ "": {} })).toThrow("Invalid INI section name");
    expect(() => convertToIni({ "a[b": {} })).toThrow("Invalid INI section name");
    expect(() => convertToIni({ "a]b": {} })).toThrow("Invalid INI section name");
    expect(() => convertToIni({ "a\nb": {} })).toThrow("Invalid INI section name");
    expect(() => convertToIni({ "a\rb": {} })).toThrow("Invalid INI section name");
  });
});
