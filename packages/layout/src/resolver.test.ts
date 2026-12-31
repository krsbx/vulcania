import { describe, expect, test } from "bun:test";
import { WidgetType } from "./enums.ts";
import { resolveChildSize } from "./resolver.ts";
import type { TextStyle, ViewStyle, WidgetDescriptor } from "./style.ts";
import type { LayoutContext, LayoutNode } from "./types.ts";

function makeContext(): LayoutContext {
  let id = 1;
  return {
    layoutIndex: new Map<number, LayoutNode>(),
    focusableNodes: [],
    scrollOffsetOf: () => ({ x: 0, y: 0 }),
    getImageSize: () => null,
    getStableId: (widget: WidgetDescriptor): number =>
      widget._virtualStableId ?? id++,
    measureText: (text: string) => ({ width: text.length * 10, height: 20 }),
  };
}

describe("resolveChildSize", () => {
  test("resolves Image intrinsic size from props.imageSize", () => {
    const ctx = makeContext();
    const img: WidgetDescriptor = {
      type: WidgetType.Image,
      props: { src: "logo.png", imageSize: { width: 64, height: 32 } },
      style: {},
    };

    expect(
      resolveChildSize({ widget: img, ctx, parentWidth: 200, parentHeight: 200 })
    ).toEqual({ width: 64, height: 32 });
  });

  test("Image explicit style dimensions override imageSize", () => {
    const ctx = makeContext();
    const img: WidgetDescriptor = {
      type: WidgetType.Image,
      props: { src: "logo.png", imageSize: { width: 64, height: 32 } },
      style: { width: 100, height: 50 },
    };

    expect(
      resolveChildSize({ widget: img, ctx, parentWidth: 200, parentHeight: 200 })
    ).toEqual({ width: 100, height: 50 });
  });

  test("TextInput sizes to value or placeholder with padding", () => {
    const ctx = makeContext();
    const input: WidgetDescriptor = {
      type: WidgetType.TextInput,
      props: { placeholder: "abc" },
      style: {},
    };

    // 3 * 10 + 32 = 62, 20 + 16 = 36
    expect(
      resolveChildSize({
        widget: input,
        ctx,
        parentWidth: 200,
        parentHeight: 200,
      })
    ).toEqual({ width: 62, height: 36 });
  });

  test("Button with text measures like Label", () => {
    const ctx = makeContext();
    const btn: WidgetDescriptor = {
      type: WidgetType.Button,
      props: { text: "OK" },
      style: {},
    };

    expect(
      resolveChildSize({ widget: btn, ctx, parentWidth: 200, parentHeight: 200 })
    ).toEqual({ width: 20, height: 20 });
  });

  test("TextInput sizes to value prop and returns 0 when empty", () => {
    const ctx = makeContext();
    const withValue: WidgetDescriptor = {
      type: WidgetType.TextInput,
      props: { value: "hello" },
      style: {},
    };
    expect(
      resolveChildSize({
        widget: withValue,
        ctx,
        parentWidth: 200,
        parentHeight: 200,
      })
    ).toEqual({ width: 82, height: 36 });

    const empty: WidgetDescriptor = {
      type: WidgetType.TextInput,
      props: {},
      style: {},
    };
    expect(
      resolveChildSize({
        widget: empty,
        ctx,
        parentWidth: 200,
        parentHeight: 200,
      })
    ).toEqual({ width: 0, height: 0 });
  });

  test("Label with string font prop forwards font name to measureText", () => {
    let seenFont: string | undefined;
    const ctx: LayoutContext = {
      ...makeContext(),
      measureText: (text: string, _style, fontName) => {
        seenFont = fontName;
        return { width: text.length * 10, height: 20 };
      },
    };
    const label: WidgetDescriptor = {
      type: WidgetType.Label,
      props: { text: "Hi", font: "mono" },
      style: {},
    };

    expect(
      resolveChildSize({
        widget: label,
        ctx,
        parentWidth: 200,
        parentHeight: 200,
      })
    ).toEqual({ width: 20, height: 20 });
    expect(seenFont).toBe("mono");
  });

  test("Label wraps overlong text and records textLayout", () => {
    const ctx = makeContext();
    const label: WidgetDescriptor = {
      type: WidgetType.Label,
      props: { text: "hello world again" },
      style: {},
    };

    const wrapped = resolveChildSize({
      widget: label,
      ctx,
      parentWidth: 80,
      parentHeight: 200,
    });
    expect(wrapped.width).toBe(80);
    expect(wrapped.height).toBeGreaterThan(20);

    const explicit: WidgetDescriptor = {
      type: WidgetType.Label,
      props: { text: "hello world again" },
      style: {
        width: 100,
        height: 50,
        lineHeight: 24,
        maxWidth: 60,
      } as TextStyle as ViewStyle,
    };
    expect(
      resolveChildSize({
        widget: explicit,
        ctx,
        parentWidth: 80,
        parentHeight: 200,
      })
    ).toEqual({ width: 100, height: 50 });
  });
});
