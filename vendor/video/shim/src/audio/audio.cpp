#include "audio/audio.hpp"

#include "demux/demux.hpp"
#include "internal.hpp"
#include "vulcania_video.h"

#include <algorithm>
#include <cstring>

namespace vvid {

void audio_open(VulcaniaVideo &v) {
  if (!v.has_audio) return;

  int err = OPUS_OK;
  v.opus = opus_decoder_create(v.audio_sample_rate, v.audio_channels, &err);
  if (err != OPUS_OK || !v.opus) {
    v.has_audio = 0;
    v.audio_track_num = -1;
    v.opus = nullptr;
    return;
  }

  v.opus_scratch.resize(static_cast<size_t>(kMaxOpusFrameSamples * v.audio_channels));
}

int audio_read(
    VulcaniaVideo &v,
    uint8_t *dst_pcm,
    int32_t dst_capacity,
    double *out_pts_ms,
    int32_t *out_bytes) {
  if (!v.has_audio || !v.opus) return VVID_EOF;

  while (v.audio_queue.empty()) {
    const int dret = demux_next_packet(v);
    if (dret != VVID_OK) return dret;
  }

  QueuedPacket pkt = std::move(v.audio_queue.front());
  v.audio_queue.erase(v.audio_queue.begin());

  const int samples = opus_decode(
      v.opus,
      pkt.data.data(),
      static_cast<opus_int32>(pkt.data.size()),
      v.opus_scratch.data(),
      kMaxOpusFrameSamples,
      0);
  if (samples < 0) {
    set_error("vvid_read_audio: opus_decode failed");
    return VVID_ERROR;
  }

  const int32_t total_bytes =
      samples * v.audio_channels * static_cast<int32_t>(sizeof(opus_int16));
  const int32_t copy_bytes = std::min(total_bytes, dst_capacity);
  if (copy_bytes > 0) {
    std::memcpy(dst_pcm, v.opus_scratch.data(), static_cast<size_t>(copy_bytes));
  }

  *out_pts_ms = pkt.pts_ms;
  *out_bytes = copy_bytes;
  return VVID_OK;
}

void audio_reset(VulcaniaVideo &v) {
  if (v.opus) opus_decoder_ctl(v.opus, OPUS_RESET_STATE);
}

void audio_close(VulcaniaVideo &v) {
  if (v.opus) {
    opus_decoder_destroy(v.opus);
    v.opus = nullptr;
  }
}

} /* namespace vvid */
