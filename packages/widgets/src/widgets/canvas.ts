/**
 * Canvas — imperative 2D drawing widget. The user draw callback receives a
 * CanvasContext (web Canvas2D-shaped) whose output feeds the same vertex
 * batches as widget painting; a `svg` prop renders a parsed document
 * instead. Draw coordinates are widget-local; nothing survives between
 * frames — redraw declaratively like every other widget.
 */
import type { BaseWidgetProps, ReconcilableWidget } from "@vulcania/core";
import { WidgetType } from "@vulcania/layout";
import type { ViewStyle } from "@vulcania/layout";
import type { CanvasContext } from "@vulcania/paint";
import type { SvgScene } from "@vulcania/tessellation";
import { parseSvgDocument } from "@vulcania/tessellation";
import { createWidget } from "../create-widget.ts";

export interface CanvasProps extends BaseWidgetProps {
  /**
   * Imperative draw callback, invoked each paint with a fresh context
   * (fillStyle etc. reset every frame — set them inside the callback).
   */
  draw?: (ctx: CanvasContext) => void;
  /**
   * SVG document source, parsed at factory time and rendered through the
   * same context (subset per @vulcania/tessellation's parseSvgDocument).
   * Parsed per rebuild — hoist big documents via `scene` instead.
   */
  svg?: string;
  /** Pre-parsed SVG scene — skips per-rebuild parsing for big documents. */
  scene?: SvgScene;
  /** Named font for fillText/measureText (see Label.font). */
  font?: string;
  style?: ViewStyle;
}

export function Canvas(props: CanvasProps): ReconcilableWidget {
  const { draw, svg, scene, font, style, key, ...handlers } = props;

  return createWidget({
    type: WidgetType.Canvas,
    props: {
      draw,
      font,
      scene: scene ?? (svg !== undefined ? parseSvgDocument(svg) : undefined),
    },
    style,
    key,
    handlers,
  });
}
