#ifndef VULCANIA_VIDEO_INTERNAL_HPP
#define VULCANIA_VIDEO_INTERNAL_HPP

#include <cstdint>
#include <memory>
#include <vector>

#include <dav1d/dav1d.h>
#include <opus.h>

#include "mkvparser/mkvparser.h"
#include "mkvparser/mkvreader.h"

namespace vvid {

constexpr int32_t kDefaultOpusSampleRate = 48000;
constexpr int32_t kMaxOpusFrameSamples = 5760; /* 120ms @ 48 kHz */

struct QueuedPacket {
  std::vector<uint8_t> data;
  double pts_ms = 0.0;
};

struct BlockCursor {
  const mkvparser::Cluster *cluster = nullptr;
  const mkvparser::BlockEntry *entry = nullptr;
  int frame_idx = 0;
  bool eof = false;
};

void set_error(const char *msg);
const char *last_error();

} /* namespace vvid */

struct VulcaniaVideo {
  std::unique_ptr<mkvparser::MkvReader> reader;
  std::unique_ptr<mkvparser::Segment> segment;
  vvid::BlockCursor cursor;

  long long video_track_num = -1;
  long long audio_track_num = -1;

  Dav1dContext *dav1d = nullptr;
  OpusDecoder *opus = nullptr;

  std::vector<vvid::QueuedPacket> video_queue;
  std::vector<vvid::QueuedPacket> audio_queue;
  std::vector<opus_int16> opus_scratch;

  int32_t width = 0;
  int32_t height = 0;
  double duration_ms = -1.0;
  int32_t has_audio = 0;
  int32_t audio_sample_rate = vvid::kDefaultOpusSampleRate;
  int32_t audio_channels = 2;
};

#endif /* VULCANIA_VIDEO_INTERNAL_HPP */
