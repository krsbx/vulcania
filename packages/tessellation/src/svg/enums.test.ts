import { describe, expect, test } from "bun:test";
import { SvgTransformType } from "./enums.ts";

describe("SvgTransformType", () => {
  test("exposes expected SVG transform vocabulary", () => {
    expect(SvgTransformType.Translate).toBe("translate");
    expect(SvgTransformType.Rotate).toBe("rotate");
    expect(SvgTransformType.Scale).toBe("scale");
    expect(SvgTransformType.Matrix).toBe("matrix");
    expect(SvgTransformType.SkewX).toBe("skewX");
    expect(SvgTransformType.SkewY).toBe("skewY");
    expect(Object.keys(SvgTransformType)).toHaveLength(6);
  });
});
