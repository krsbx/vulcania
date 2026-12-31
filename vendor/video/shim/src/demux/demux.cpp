#include "demux/demux.hpp"

#include "internal.hpp"
#include "vulcania_video.h"

#include <cstring>

namespace vvid {

void demux_reset(VulcaniaVideo &v) {
  v.cursor.cluster = v.segment ? v.segment->GetFirst() : nullptr;
  v.cursor.entry = nullptr;
  v.cursor.frame_idx = 0;
  v.cursor.eof = (v.cursor.cluster == nullptr || v.cursor.cluster->EOS());
}

int demux_open(VulcaniaVideo &v, const char *path) {
  v.reader = std::make_unique<mkvparser::MkvReader>();
  if (v.reader->Open(path) != 0) {
    set_error("vvid_open: failed to open file");
    return VVID_ERROR;
  }

  long long pos = 0;
  mkvparser::EBMLHeader ebml_header;
  if (ebml_header.Parse(v.reader.get(), pos) < 0) {
    set_error("vvid_open: invalid EBML/WebM header");
    return VVID_ERROR;
  }

  mkvparser::Segment *raw_segment = nullptr;
  if (mkvparser::Segment::CreateInstance(v.reader.get(), pos, raw_segment) != 0 ||
      !raw_segment) {
    set_error("vvid_open: failed to create WebM segment");
    return VVID_ERROR;
  }
  v.segment.reset(raw_segment);

  if (v.segment->Load() < 0) {
    set_error("vvid_open: failed to load WebM segment");
    return VVID_ERROR;
  }

  if (const auto *info = v.segment->GetInfo()) {
    const long long dur_ns = info->GetDuration();
    if (dur_ns >= 0) {
      v.duration_ms = static_cast<double>(dur_ns) / 1e6;
    }
  }

  const auto *tracks = v.segment->GetTracks();
  if (!tracks) {
    set_error("vvid_open: WebM has no tracks");
    return VVID_ERROR;
  }

  for (unsigned long i = 0; i < tracks->GetTracksCount(); ++i) {
    const mkvparser::Track *track = tracks->GetTrackByIndex(i);
    if (!track || !track->GetCodecId()) continue;

    const char *codec_id = track->GetCodecId();
    if (track->GetType() == mkvparser::Track::kVideo &&
        v.video_track_num < 0 &&
        std::strcmp(codec_id, "V_AV1") == 0) {
      const auto *vt = static_cast<const mkvparser::VideoTrack *>(track);
      v.video_track_num = track->GetNumber();
      v.width = static_cast<int32_t>(vt->GetWidth());
      v.height = static_cast<int32_t>(vt->GetHeight());
    } else if (track->GetType() == mkvparser::Track::kAudio &&
               v.audio_track_num < 0 &&
               std::strcmp(codec_id, "A_OPUS") == 0) {
      const auto *at = static_cast<const mkvparser::AudioTrack *>(track);
      v.audio_track_num = track->GetNumber();
      v.audio_sample_rate = kDefaultOpusSampleRate;
      const int32_t ch = static_cast<int32_t>(at->GetChannels());
      v.audio_channels = (ch > 0 && ch <= 2) ? ch : 2;
      v.has_audio = 1;
    }
  }

  if (v.video_track_num < 0 || v.width <= 0 || v.height <= 0) {
    set_error("vvid_open: no AV1 (V_AV1) video track found");
    return VVID_ERROR;
  }

  demux_reset(v);
  return VVID_OK;
}

int demux_next_packet(VulcaniaVideo &v) {
  auto &c = v.cursor;

  while (!c.eof) {
    if (!c.cluster || c.cluster->EOS()) {
      c.eof = true;
      return VVID_EOF;
    }

    if (!c.entry) {
      if (c.cluster->GetFirst(c.entry) < 0) {
        set_error("mkvparser: cluster GetFirst failed");
        return VVID_ERROR;
      }
      if (!c.entry || c.entry->EOS()) {
        c.cluster = v.segment->GetNext(c.cluster);
        c.entry = nullptr;
        c.frame_idx = 0;
        continue;
      }
      c.frame_idx = 0;
    }

    if (!c.entry || c.entry->EOS()) {
      c.cluster = v.segment->GetNext(c.cluster);
      c.entry = nullptr;
      c.frame_idx = 0;
      continue;
    }

    const mkvparser::Block *block = c.entry->GetBlock();
    if (block && c.frame_idx < block->GetFrameCount()) {
      const mkvparser::Block::Frame &frame = block->GetFrame(c.frame_idx++);
      const long long track_num = block->GetTrackNumber();
      const bool is_video = (track_num == v.video_track_num);
      const bool is_audio = (v.audio_track_num >= 0 && track_num == v.audio_track_num);

      if (!is_video && !is_audio) continue;

      const long long time_ns = block->GetTime(c.cluster);
      QueuedPacket pkt;
      pkt.pts_ms = (time_ns >= 0 ? static_cast<double>(time_ns) : 0.0) / 1e6;
      pkt.data.resize(static_cast<size_t>(frame.len));

      auto *reader = const_cast<mkvparser::IMkvReader *>(v.segment->m_pReader);
      if (frame.Read(reader, pkt.data.data()) < 0) {
        set_error("mkvparser: frame Read failed");
        return VVID_ERROR;
      }

      if (is_video) {
        v.video_queue.push_back(std::move(pkt));
      } else {
        v.audio_queue.push_back(std::move(pkt));
      }
      return VVID_OK;
    }

    const mkvparser::BlockEntry *next_entry = nullptr;
    if (c.cluster->GetNext(c.entry, next_entry) < 0) {
      set_error("mkvparser: cluster GetNext failed");
      return VVID_ERROR;
    }
    if (!next_entry || next_entry->EOS()) {
      c.cluster = v.segment->GetNext(c.cluster);
      c.entry = nullptr;
    } else {
      c.entry = next_entry;
    }
    c.frame_idx = 0;
  }

  return VVID_EOF;
}

void demux_seek(VulcaniaVideo &v, double pts_ms) {
  v.video_queue.clear();
  v.audio_queue.clear();

  double clamped = pts_ms < 0.0 ? 0.0 : pts_ms;
  if (v.duration_ms > 0.0 && clamped > v.duration_ms) {
    clamped = v.duration_ms;
  }

  if (clamped <= 0.0) {
    demux_reset(v);
    return;
  }

  const long long target_ns = static_cast<long long>(clamped * 1e6);
  const auto *cues = v.segment->GetCues();
  const auto *tracks = v.segment->GetTracks();
  const mkvparser::Track *vt =
      tracks ? tracks->GetTrackByNumber(static_cast<unsigned long>(v.video_track_num))
             : nullptr;

  if (cues && vt) {
    const mkvparser::CuePoint *cp = nullptr;
    const mkvparser::CuePoint::TrackPosition *tp = nullptr;
    if (cues->Find(target_ns, vt, cp, tp) && cp && tp) {
      const long long cue_time_ns = cp->GetTime(v.segment.get());
      const mkvparser::Cluster *cluster = v.segment->FindCluster(cue_time_ns);
      if (cluster && !cluster->EOS()) {
        v.cursor = {cluster, nullptr, 0, false};
        return;
      }
    }
  }

  demux_reset(v);
}

} /* namespace vvid */
