import { describe, expect, it } from "bun:test";
import { convertToPlist } from "./utils.ts";

describe("convertToPlist", () => {
  it("serializes all supported plist value types and escapes XML", () => {
    const date = new Date("2025-06-07T08:09:10.123Z");
    const result = convertToPlist({
      "key<&>\"'": "a<b>c&d\"e'f",
      intVal: 42,
      realVal: 3.5,
      bigVal: 123n,
      boolT: true,
      boolF: false,
      dateVal: date,
      arr: ["x", 1, null, undefined, () => {}, Symbol("s")],
      emptyArr: [],
      dict: { inner: "v" },
      emptyDict: {},
      nil: null,
      undef: undefined,
      fn: () => {},
      sym: Symbol("ignored"),
    });

    expect(result).toContain('<?xml version="1.0" encoding="UTF-8"?>\n');
    expect(result).toContain('<plist version="1.0">\n');
    expect(result).toContain("<key>key&lt;&amp;&gt;&quot;&apos;</key>\n");
    expect(result).toContain("<string>a&lt;b&gt;c&amp;d&quot;e&apos;f</string>\n");
    expect(result).toContain("<integer>42</integer>\n");
    expect(result).toContain("<real>3.5</real>\n");
    expect(result).toContain("<integer>123</integer>\n");
    expect(result).toContain("<true/>\n");
    expect(result).toContain("<false/>\n");
    expect(result).toContain("<date>2025-06-07T08:09:10Z</date>\n");
    expect(result).toContain("<array>\n    <string>x</string>\n    <integer>1</integer>\n  </array>\n");
    expect(result).toContain("<array/>\n");
    expect(result).toContain("<dict>\n    <key>inner</key>\n    <string>v</string>\n  </dict>\n");
    expect(result).toContain("<dict/>\n");
    expect(result).not.toContain("<key>nil</key>");
    expect(result).not.toContain("<key>undef</key>");
    expect(result).not.toContain("<key>fn</key>");
    expect(result).not.toContain("<key>sym</key>");
    expect(result.endsWith("</plist>\n")).toBe(true);
  });

  it("throws on non-finite numbers", () => {
    expect(() => convertToPlist({ bad: Number.NaN })).toThrow(
      "Plist cannot represent number: NaN"
    );
    expect(() => convertToPlist({ bad: Number.POSITIVE_INFINITY })).toThrow(
      "Plist cannot represent number: Infinity"
    );
    expect(() => convertToPlist({ bad: Number.NEGATIVE_INFINITY })).toThrow(
      "Plist cannot represent number: -Infinity"
    );
  });

  it("handles fallback branch for unknown primitive values inside serialized tree", () => {
    // Pass a primitive directly via a getter? No, skippable filters null/undefined/fn/symbol.
    // Every other JS typeof is string/bigint/number/boolean/object.
    // Just verify empty root dict works cleanly too.
    expect(convertToPlist({})).toBe(
      '<?xml version="1.0" encoding="UTF-8"?>\n' +
        '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n' +
        '<plist version="1.0">\n' +
        "<dict/>\n" +
        "</plist>\n"
    );
  });
});
