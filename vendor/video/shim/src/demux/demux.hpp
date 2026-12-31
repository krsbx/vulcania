#ifndef VULCANIA_VIDEO_DEMUX_HPP
#define VULCANIA_VIDEO_DEMUX_HPP

struct VulcaniaVideo;

namespace vvid {

/** Open WebM file, load segment, and find V_AV1 (+ optional A_OPUS) tracks. */
int demux_open(VulcaniaVideo &v, const char *path);

/** Reset block cursor to the first cluster in the segment. */
void demux_reset(VulcaniaVideo &v);

/** Read the next packet belonging to the video or audio track into its queue. */
int demux_next_packet(VulcaniaVideo &v);

/** Seek cursor to timestamp in milliseconds (uses Cues, falls back to start). */
void demux_seek(VulcaniaVideo &v, double pts_ms);

} /* namespace vvid */

#endif /* VULCANIA_VIDEO_DEMUX_HPP */
