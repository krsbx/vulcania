/**
 * Video — decoupled widget wrapping @vulcania/widgets' Custom widget.
 */
import type { BaseWidgetProps, ReconcilableWidget } from "@vulcania/core";
import type { ViewStyle } from "@vulcania/layout";
import { Custom, type CustomPaintOptions } from "@vulcania/widgets";
import { VideoFit, VideoState } from "./enums.ts";
import { computeFitRect } from "./fit.ts";
import type { VideoPlayerContract } from "./types.ts";

export interface VideoProps extends BaseWidgetProps {
  player: VideoPlayerContract;
  renderer?: unknown;
  fit?: VideoFit;
  autoTick?: boolean;
  style?: ViewStyle;
}

export function Video(props: VideoProps): ReconcilableWidget {
  const { player, renderer, fit, autoTick = true, style, key, ...rest } = props;

  const paint = (options: CustomPaintOptions): void => {
    const { gpu, x, y, width, height } = options;

    if (autoTick && player.state === VideoState.Playing) {
      player.tick();
    }

    const texture = renderer ? player.syncTexture(renderer) : player.texture;
    const info = player.info;

    if (!texture || !info) return;

    const drawRect = computeFitRect({
      boxX: x,
      boxY: y,
      boxWidth: width,
      boxHeight: height,
      videoWidth: info.width,
      videoHeight: info.height,
      fit: fit ?? player.fit ?? VideoFit.Contain,
    });

    gpu.pushClip?.({ x, y, w: width, h: height });
    gpu.drawTexture({
      texture,
      x: drawRect.x,
      y: drawRect.y,
      w: drawRect.w,
      h: drawRect.h,
    });
    gpu.popClip?.();
  };

  return Custom({
    key,
    style: {
      backgroundColor: "#000000",
      ...style,
    },
    paint,
    ...rest,
  });
}
