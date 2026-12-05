import type { Painter, TextPainter } from "../paint.ts";

export interface CanvasContextOptions {
  /** The Painter surface the context emits into (structural — mockable). */
  gpu: Painter;
  /** Text renderer for fillText/measureText. fillText throws without one. */
  font?: TextPainter;
  /**
   * Widget origin in screen space — the context's initial translation, so
   * draw coordinates are widget-local (0,0 = top-left of the widget).
   */
  x: number;
  y: number;
}
