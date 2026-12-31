#ifndef VULCANIA_VIDEO_H
#define VULCANIA_VIDEO_H

#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

#if defined(_WIN32)
#define VVID_API __declspec(dllexport)
#else
#define VVID_API __attribute__((visibility("default")))
#endif

/** Opaque decoder handle (WebM + AV1/dav1d + Opus/libopus). */
typedef struct VulcaniaVideo VulcaniaVideo;

/** Status codes returned by vvid_read_* and vvid_seek. */
typedef enum VvidStatus {
  VVID_OK = 0,
  VVID_EOF = 1,
  VVID_ERROR = -1,
} VvidStatus;

/** Pixel format produced by vvid_read_video. */
typedef enum VvidPixelFormat {
  VVID_PIX_FMT_I420 = 0,
  VVID_PIX_FMT_RGBA32 = 1,
} VvidPixelFormat;

/**
 * Open a WebM file for decoding.
 * Returns NULL on failure (inspect vvid_last_error()).
 */
VVID_API VulcaniaVideo *vvid_open(const char *path);

/** Thread-local UTF-8 error message for the most recent failure. */
VVID_API const char *vvid_last_error(void);

VVID_API int32_t vvid_width(const VulcaniaVideo *v);
VVID_API int32_t vvid_height(const VulcaniaVideo *v);
/** Duration in milliseconds, or -1 if unknown/live. */
VVID_API double vvid_duration_ms(const VulcaniaVideo *v);
/** Returns VvidPixelFormat of decoded frames. */
VVID_API int32_t vvid_pixel_format(const VulcaniaVideo *v);

VVID_API int32_t vvid_has_audio(const VulcaniaVideo *v);
VVID_API int32_t vvid_audio_sample_rate(const VulcaniaVideo *v);
VVID_API int32_t vvid_audio_channels(const VulcaniaVideo *v);

/**
 * Decode the next video frame into `dst`.
 * - For VVID_PIX_FMT_I420: tightly packed Y (w*h) + U (w/2*h/2) + V (w/2*h/2).
 * - For VVID_PIX_FMT_RGBA32: tightly packed RGBA8888 (w*h*4).
 */
VVID_API int32_t vvid_read_video(
    VulcaniaVideo *v,
    uint8_t *dst,
    int32_t dst_capacity,
    double *out_pts_ms,
    int32_t *out_bytes);

/**
 * Decode the next audio chunk into interleaved signed 16-bit PCM (`S16LE`).
 */
VVID_API int32_t vvid_read_audio(
    VulcaniaVideo *v,
    uint8_t *dst_pcm,
    int32_t dst_capacity,
    double *out_pts_ms,
    int32_t *out_bytes);

/** Seek to timestamp in milliseconds (returns VVID_OK or VVID_ERROR). */
VVID_API int32_t vvid_seek(VulcaniaVideo *v, double pts_ms);

/** Close the stream and release all decoder resources. */
VVID_API void vvid_close(VulcaniaVideo *v);

#ifdef __cplusplus
}
#endif

#endif /* VULCANIA_VIDEO_H */
