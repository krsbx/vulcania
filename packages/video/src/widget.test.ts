import type { TextureHandle } from "@vulcania/gpu";
import {
  type CustomPaintOptions,
  renderHeadless,
  serializeLayoutTree,
} from "@vulcania/widgets";
import { describe, expect, mock, test } from "bun:test";
import { VideoFit, VideoPixelFormat, VideoReadStatus } from "./enums.ts";
import { VideoPlayer } from "./player/sync.ts";
import type { VideoBackend } from "./types.ts";
import { Video } from "./widget.ts";

function createMockBackend(): VideoBackend {
  return {
    name: "mock",
    open: () => ({
      width: 16,
      height: 9,
      pixelFormat: VideoPixelFormat.I420,
      durationMs: 1000,
      hasAudio: false,
      audioSampleRate: 0,
      audioChannels: 0,
    }),
    readVideo: () => ({ status: VideoReadStatus.Ok, ptsMs: 0, bytes: 0 }),
    readAudio: () => ({ status: VideoReadStatus.Eof, ptsMs: 0, bytes: 0 }),
    seek: () => {},
    close: () => {},
  };
}

describe("Video widget", () => {
  test("wraps Custom widget and paints without crashing before texture upload", () => {
    const player = new VideoPlayer({
      backend: createMockBackend(),
      audio: false,
    });
    player.open("demo.webm");

    const frame = renderHeadless(
      Video({ player, style: { width: 320, height: 180 } }),
      { width: 800, height: 600 }
    );
    const tree = serializeLayoutTree(frame.root);

    expect(tree.type).toBe("Custom");
    expect(tree.w).toBe(320);
    expect(tree.h).toBe(180);

    player.close();
  });

  test("auto-ticks when playing and draws fitted texture clipped to box", () => {
    const player = new VideoPlayer({
      backend: createMockBackend(),
      audio: false,
    });
    player.open("demo.webm");
    player.play(100);

    const fakeTexture = {} as TextureHandle;
    const tickSpy = mock(() => true);
    const syncSpy = mock(() => fakeTexture);
    player.tick = tickSpy;
    player.syncTexture = syncSpy;

    const pushClip = mock(() => {});
    const drawTexture = mock(() => {});
    const popClip = mock(() => {});
    const fakeRenderer = {};

    const widget = Video({
      player,
      renderer: fakeRenderer,
      fit: VideoFit.Contain,
      style: { width: 320, height: 180 },
    });

    const paint = widget.props.paint as (options: CustomPaintOptions) => void;
    paint({
      gpu: { pushClip, drawTexture, popClip },
      x: 10,
      y: 20,
      width: 320,
      height: 180,
    } as unknown as CustomPaintOptions);

    expect(tickSpy).toHaveBeenCalledTimes(1);
    expect(syncSpy).toHaveBeenCalledWith(fakeRenderer);
    expect(pushClip).toHaveBeenCalledWith({ x: 10, y: 20, w: 320, h: 180 });
    expect(drawTexture).toHaveBeenCalledWith({
      texture: fakeTexture,
      x: 10,
      y: 20,
      w: 320,
      h: 180,
    });
    expect(popClip).toHaveBeenCalledTimes(1);

    player.close();
  });
});
