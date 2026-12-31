import { WidgetType } from "@vulcania/layout";
import { describe, expect, test } from "bun:test";
import { Image } from "./image.ts";

describe("Image", () => {
  test("stores src, width, height, style, and key", () => {
    const img = Image({
      src: "logo.png",
      width: 64,
      height: 32,
      style: { opacity: 0.8 },
      key: "logo",
    });

    expect(img.type).toBe(WidgetType.Image);
    expect(img.props).toEqual({ src: "logo.png", width: 64, height: 32 });
    expect(img.style).toEqual({ opacity: 0.8 });
    expect(img.key).toBe("logo");
  });
});
