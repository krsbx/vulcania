#ifndef VULCANIA_VIDEO_AUDIO_HPP
#define VULCANIA_VIDEO_AUDIO_HPP

#include <cstdint>

struct VulcaniaVideo;

namespace vvid {

void audio_open(VulcaniaVideo &v);
int audio_read(
    VulcaniaVideo &v,
    uint8_t *dst_pcm,
    int32_t dst_capacity,
    double *out_pts_ms,
    int32_t *out_bytes);
void audio_reset(VulcaniaVideo &v);
void audio_close(VulcaniaVideo &v);

} /* namespace vvid */

#endif /* VULCANIA_VIDEO_AUDIO_HPP */
