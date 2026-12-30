/**
 * Custom — the raw escape hatch. The paint callback receives the Painter
 * surface and the widget's screen rect directly (flying-pan parity), for
 * cases CanvasContext's Canvas-2D shape doesn't fit.
 */
import type {
  BaseWidgetProps,
  InteractionStates,
  ReconcilableWidget,
} from "@vulcania/core";
import { WidgetType } from "@vulcania/layout";
import type { LayoutNode, ViewStyle } from "@vulcania/layout";
import type { PaintContext, Painter } from "@vulcania/paint";
import { createWidget } from "../create-widget.ts";

export interface CustomPaintOptions {
  /** The structural Painter surface — every GpuRenderer draw call. */
  gpu: Painter;
  /** The widget's screen-space rect. */
  x: number;
  y: number;
  width: number;
  height: number;
  /** The walk-resolved style (pseudo-state overrides applied). */
  style: ViewStyle;
  states: InteractionStates;
  /** Full paint context (fonts, stateStore, animationManager, etc.). */
  ctx: PaintContext;
  /** Laid-out paint node (widget descriptor, bounds, textLayout). */
  node: LayoutNode;
}

export interface CustomProps extends BaseWidgetProps {
  /** Invoked each paint, after the walk painted shadow/border/background. */
  paint?: (options: CustomPaintOptions) => void;
  style?: ViewStyle;
}

export function Custom(props: CustomProps): ReconcilableWidget {
  const { paint, style, key, ...handlers } = props;

  return createWidget({
    type: WidgetType.Custom,
    props: { paint },
    style,
    key,
    handlers,
  });
}
