#include "vulcania_video.h"

#include "audio/audio.hpp"
#include "demux/demux.hpp"
#include "internal.hpp"
#include "video/video.hpp"

#include <cstdio>
#include <memory>

namespace vvid {

namespace {
#if defined(_MSC_VER)
thread_local char g_last_error[512];
#else
_Thread_local char g_last_error[512];
#endif
} /* namespace */

void set_error(const char *msg) {
  if (!msg) {
    g_last_error[0] = '\0';
    return;
  }
  std::snprintf(g_last_error, sizeof(g_last_error), "%s", msg);
}

const char *last_error() {
  return g_last_error;
}

} /* namespace vvid */

extern "C" {

const char *vvid_last_error(void) {
  return vvid::last_error();
}

VulcaniaVideo *vvid_open(const char *path) {
  vvid::set_error(nullptr);
  if (!path || path[0] == '\0') {
    vvid::set_error("vvid_open: empty path");
    return nullptr;
  }

  auto v = std::make_unique<VulcaniaVideo>();
  if (vvid::demux_open(*v, path) != VVID_OK) return nullptr;
  if (vvid::video_open(*v) != VVID_OK) return nullptr;
  vvid::audio_open(*v);

  return v.release();
}

int32_t vvid_width(const VulcaniaVideo *v) { return v ? v->width : 0; }
int32_t vvid_height(const VulcaniaVideo *v) { return v ? v->height : 0; }
double vvid_duration_ms(const VulcaniaVideo *v) { return v ? v->duration_ms : -1.0; }
int32_t vvid_pixel_format(const VulcaniaVideo *v) {
  (void)v;
  return VVID_PIX_FMT_I420;
}
int32_t vvid_has_audio(const VulcaniaVideo *v) { return v ? v->has_audio : 0; }
int32_t vvid_audio_sample_rate(const VulcaniaVideo *v) {
  return v ? v->audio_sample_rate : 0;
}
int32_t vvid_audio_channels(const VulcaniaVideo *v) {
  return v ? v->audio_channels : 0;
}

int32_t vvid_read_video(
    VulcaniaVideo *v,
    uint8_t *dst,
    int32_t dst_capacity,
    double *out_pts_ms,
    int32_t *out_bytes) {
  if (!v || !v->dav1d || !dst || !out_pts_ms || !out_bytes) {
    vvid::set_error("vvid_read_video: invalid arguments");
    return VVID_ERROR;
  }
  *out_bytes = 0;
  *out_pts_ms = 0.0;
  return vvid::video_read(*v, dst, dst_capacity, out_pts_ms, out_bytes);
}

int32_t vvid_read_audio(
    VulcaniaVideo *v,
    uint8_t *dst_pcm,
    int32_t dst_capacity,
    double *out_pts_ms,
    int32_t *out_bytes) {
  if (!v || !dst_pcm || !out_pts_ms || !out_bytes) {
    vvid::set_error("vvid_read_audio: invalid arguments");
    return VVID_ERROR;
  }
  *out_bytes = 0;
  *out_pts_ms = 0.0;
  return vvid::audio_read(*v, dst_pcm, dst_capacity, out_pts_ms, out_bytes);
}

int32_t vvid_seek(VulcaniaVideo *v, double pts_ms) {
  if (!v || !v->segment) {
    vvid::set_error("vvid_seek: null handle");
    return VVID_ERROR;
  }
  vvid::demux_seek(*v, pts_ms);
  vvid::video_flush(*v);
  vvid::audio_reset(*v);
  return VVID_OK;
}

void vvid_close(VulcaniaVideo *v) {
  if (!v) return;
  vvid::video_close(*v);
  vvid::audio_close(*v);
  delete v;
}

} /* extern "C" */
