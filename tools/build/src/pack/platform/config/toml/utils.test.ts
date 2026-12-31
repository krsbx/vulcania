import { describe, expect, it } from "bun:test";
import { convertToToml } from "./utils.ts";

describe("convertToToml", () => {
  it("serializes primitives, special numbers, dates, and escapes strings", () => {
    const date = new Date("2025-03-04T05:06:07.000Z");
    const result = convertToToml({
      plain: "ok",
      "quoted.key": "a\\b\"c\bd\te\nf\fg\rh\u0001\u007f",
      bool: true,
      big: 7n,
      num: 12,
      nan: Number.NaN,
      inf: Number.POSITIVE_INFINITY,
      ninf: Number.NEGATIVE_INFINITY,
      date,
      nil: null,
      undef: undefined,
      fn: () => {},
      sym: Symbol("ignored"),
    });

    expect(result).toBe(
      [
        'plain="ok"',
        '"quoted.key"="a\\\\b\\"c\\bd\\te\\nf\\fg\\rh\\u0001\\u007f"',
        "bool=true",
        "big=7",
        "num=12",
        "nan=nan",
        "inf=inf",
        "ninf=-inf",
        "date=2025-03-04T05:06:07.000Z",
      ].join("\n") + "\n"
    );
  });

  it("serializes arrays including inline tables and empty inline tables", () => {
    const result = convertToToml({
      arr: [1, "two", null, { a: 1, "b.c": "d" }, {}],
      emptyArr: [],
    });

    expect(result).toBe(
      'arr=[1, "two", { a = 1, "b.c" = "d" }, {}]\nemptyArr=[]\n'
    );
  });

  it("serializes nested tables and arrays of tables after top-level scalars", () => {
    const result = convertToToml({
      title: "App",
      owner: {
        name: "Alice",
        meta: { role: "dev" },
      },
      items: [{ id: 1 }, { id: 2 }],
    });

    expect(result).toBe(
      [
        'title="App"',
        "[owner]",
        'name="Alice"',
        "[owner.meta]",
        'role="dev"',
        "[[items]]",
        "id=1",
        "[[items]]",
        "id=2",
      ].join("\n") + "\n"
    );
  });
});
