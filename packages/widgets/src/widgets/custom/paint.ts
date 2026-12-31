/** Custom painter — hand the raw Painter surface + rect to the user callback. */
import { propsOf } from "@vulcania/core";
import type { WidgetPainter } from "@vulcania/paint";
import type { CustomProps } from "../custom.ts";

export const paintCustom: WidgetPainter = (ctx, node, style, states) => {
  const props = propsOf<CustomProps>(node.widget);

  props.paint?.({
    gpu: ctx.gpu,
    x: node.screenX,
    y: node.screenY,
    width: node.width,
    height: node.height,
    style,
    states,
    ctx,
    node,
  });
};
