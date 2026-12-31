#include "video/video.hpp"

#include "demux/demux.hpp"
#include "internal.hpp"
#include "vulcania_video.h"

#include <cerrno>
#include <cmath>
#include <cstddef>
#include <cstring>

namespace vvid {

namespace {

void copy_plane(
    uint8_t *dst,
    const uint8_t *src,
    ptrdiff_t src_stride,
    int32_t width,
    int32_t height) {
  for (int32_t y = 0; y < height; ++y) {
    std::memcpy(
        dst + static_cast<size_t>(y) * static_cast<size_t>(width),
        src + static_cast<ptrdiff_t>(y) * src_stride,
        static_cast<size_t>(width));
  }
}

void copy_i420(const Dav1dPicture &pic, uint8_t *dst) {
  const int32_t w = pic.p.w;
  const int32_t h = pic.p.h;
  const int32_t uv_w = (w + 1) / 2;
  const int32_t uv_h = (h + 1) / 2;

  uint8_t *y_dst = dst;
  uint8_t *u_dst = y_dst + static_cast<size_t>(w) * static_cast<size_t>(h);
  uint8_t *v_dst = u_dst + static_cast<size_t>(uv_w) * static_cast<size_t>(uv_h);

  copy_plane(y_dst, static_cast<const uint8_t *>(pic.data[0]), pic.stride[0], w, h);
  copy_plane(u_dst, static_cast<const uint8_t *>(pic.data[1]), pic.stride[1], uv_w, uv_h);
  copy_plane(v_dst, static_cast<const uint8_t *>(pic.data[2]), pic.stride[1], uv_w, uv_h);
}

void free_packet_buf(const uint8_t *buf, void * /*cookie*/) {
  delete[] buf;
}

} /* namespace */

int video_open(VulcaniaVideo &v) {
  Dav1dSettings settings;
  dav1d_default_settings(&settings);
  settings.n_threads = 2;

  if (dav1d_open(&v.dav1d, &settings) < 0 || !v.dav1d) {
    set_error("vvid_open: dav1d_open failed");
    return VVID_ERROR;
  }
  return VVID_OK;
}

int video_read(
    VulcaniaVideo &v,
    uint8_t *dst,
    int32_t dst_capacity,
    double *out_pts_ms,
    int32_t *out_bytes) {
  const int32_t uv_w = (v.width + 1) / 2;
  const int32_t uv_h = (v.height + 1) / 2;
  const int32_t needed = v.width * v.height + 2 * uv_w * uv_h;

  if (dst_capacity < needed) {
    set_error("vvid_read_video: destination buffer too small");
    return VVID_ERROR;
  }

  for (;;) {
    Dav1dPicture pic{};
    const int ret = dav1d_get_picture(v.dav1d, &pic);
    if (ret == 0) {
      if (pic.p.layout != DAV1D_PIXEL_LAYOUT_I420 || pic.p.bpc != 8) {
        dav1d_picture_unref(&pic);
        set_error("vvid_read_video: only 8-bit I420 AV1 output is supported in v1");
        return VVID_ERROR;
      }
      copy_i420(pic, dst);
      *out_pts_ms = static_cast<double>(pic.m.timestamp) / 1000.0;
      *out_bytes = needed;
      dav1d_picture_unref(&pic);
      return VVID_OK;
    }

    if (ret != DAV1D_ERR(EAGAIN)) {
      set_error("vvid_read_video: dav1d_get_picture failed");
      return VVID_ERROR;
    }

    while (v.video_queue.empty()) {
      const int dret = demux_next_packet(v);
      if (dret != VVID_OK) return dret;
    }

    QueuedPacket pkt = std::move(v.video_queue.front());
    v.video_queue.erase(v.video_queue.begin());

    auto *copy = new uint8_t[pkt.data.size()];
    std::memcpy(copy, pkt.data.data(), pkt.data.size());

    Dav1dData data{};
    if (dav1d_data_wrap(&data, copy, pkt.data.size(), free_packet_buf, nullptr) < 0) {
      delete[] copy;
      set_error("vvid_read_video: dav1d_data_wrap failed");
      return VVID_ERROR;
    }
    data.m.timestamp = static_cast<int64_t>(std::llround(pkt.pts_ms * 1000.0));

    const int send_ret = dav1d_send_data(v.dav1d, &data);
    if (send_ret < 0 && send_ret != DAV1D_ERR(EAGAIN)) {
      dav1d_data_unref(&data);
      set_error("vvid_read_video: dav1d_send_data failed");
      return VVID_ERROR;
    }
  }
}

void video_flush(VulcaniaVideo &v) {
  if (v.dav1d) dav1d_flush(v.dav1d);
}

void video_close(VulcaniaVideo &v) {
  if (v.dav1d) dav1d_close(&v.dav1d);
}

} /* namespace vvid */
