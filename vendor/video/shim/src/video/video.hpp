#ifndef VULCANIA_VIDEO_VIDEO_HPP
#define VULCANIA_VIDEO_VIDEO_HPP

#include <cstdint>

struct VulcaniaVideo;

namespace vvid {

int video_open(VulcaniaVideo &v);
int video_read(
    VulcaniaVideo &v,
    uint8_t *dst,
    int32_t dst_capacity,
    double *out_pts_ms,
    int32_t *out_bytes);
void video_flush(VulcaniaVideo &v);
void video_close(VulcaniaVideo &v);

} /* namespace vvid */

#endif /* VULCANIA_VIDEO_VIDEO_HPP */
