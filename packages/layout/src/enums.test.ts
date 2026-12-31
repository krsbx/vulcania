import { describe, expect, test } from "bun:test";
import {
  AnimatableProperty,
  BackgroundType,
  CircularProgressDirection,
  EasingName,
  FlexAlign,
  FlexDirection,
  FlexJustify,
  FlexWrap,
  ListOrientation,
  Overflow,
  PointerEvents,
  Position,
  ProgressBarOrientation,
  ProgressDirection,
  ProgressType,
  ProgressValueType,
  SizeUnit,
  SpacingType,
  TextAlign,
  TextWrap,
  WidgetType,
} from "./enums.ts";

describe("layout enums", () => {
  test("enum values match expected CSS/toolkit tokens", () => {
    expect(SizeUnit.Pixel).toBe("px");
    expect(SizeUnit.EM).toBe("em");
    expect(SizeUnit.REM).toBe("rem");
    expect(SizeUnit.Percentage).toBe("%");
    expect(FlexJustify.SpaceBetween).toBe("space-between");
    expect(FlexAlign.Baseline).toBe("baseline");
    expect(TextAlign.Center).toBe("center");
    expect(EasingName.EaseInOut).toBe("ease-in-out");
    expect(AnimatableProperty.BackgroundColor).toBe("backgroundColor");
    expect(BackgroundType.Linear).toBe("linear");
    expect(Position.Absolute).toBe("absolute");
    expect(FlexDirection.Row).toBe("row");
    expect(FlexWrap.Wrap).toBe("wrap");
    expect(TextWrap.NoWrap).toBe("nowrap");
    expect(WidgetType.List).toBe("List");
    expect(ProgressBarOrientation.Horizontal).toBe("horizontal");
    expect(ProgressDirection.Backward).toBe("backward");
    expect(ProgressType.Indeterminate).toBe("indeterminate");
    expect(ProgressValueType.Fraction).toBe("fraction");
    expect(CircularProgressDirection.CounterClockwise).toBe("counterclockwise");
    expect(SpacingType.Padding).toBe("padding");
    expect(PointerEvents.None).toBe("none");
    expect(ListOrientation.Vertical).toBe("vertical");
    expect(Overflow.Hidden).toBe("hidden");
  });
});
