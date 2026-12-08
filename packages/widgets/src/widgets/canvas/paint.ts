/** Canvas painter — clip to the widget rect, run the draw/svg through CanvasContext. */
import { propsOf } from "@vulcania/core";
import {
  CanvasContext,
  resolveFont,
  type WidgetPainter,
} from "@vulcania/paint";
import type { CanvasProps } from "../canvas.ts";

export const paintCanvas: WidgetPainter = (ctx, node) => {
  const props = propsOf<CanvasProps>(node.widget);

  // Canvas output isn't bounded by the widget rect unless we clip — the
  // scissor is the only clip CanvasContext has (no path clip in v1).
  ctx.gpu.pushClip?.({
    x: node.screenX,
    y: node.screenY,
    w: node.width,
    h: node.height,
  });

  const canvas = new CanvasContext({
    gpu: ctx.gpu,
    font: resolveFont(ctx, node),
    x: node.screenX,
    y: node.screenY,
  });

  const scene = props.scene;

  if (scene) {
    for (const item of scene.items) {
      canvas.save();
      canvas.transform(item.matrix);
      canvas.globalAlpha = item.opacity;

      if (item.fill !== null) {
        canvas.fillStyle = item.fill;
        canvas.fill(item.path);
      }

      if (item.stroke !== null) {
        canvas.strokeStyle = item.stroke.color;
        canvas.lineWidth = item.stroke.width;
        canvas.stroke(item.path);
      }

      canvas.restore();
    }
  }

  props.draw?.(canvas);

  ctx.gpu.popClip?.();
};
