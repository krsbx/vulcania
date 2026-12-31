cmake_minimum_required(VERSION 3.20)
project(vulcania_video LANGUAGES C CXX)

set(CMAKE_C_STANDARD 11)
set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_POSITION_INDEPENDENT_CODE ON)

# Expects full checkouts of vendor/video/{dav1d,opus,libwebm} in CI
# (dev working trees use sparse-checkout for headers only).
set(VIDEO_VENDOR_DIR "${CMAKE_CURRENT_SOURCE_DIR}/..")

# opus (BSD-3-Clause)
set(OPUS_BUILD_PROGRAMS OFF CACHE BOOL "" FORCE)
set(OPUS_BUILD_TESTING OFF CACHE BOOL "" FORCE)
set(OPUS_BUILD_SHARED_LIBRARY OFF CACHE BOOL "" FORCE)
add_subdirectory("${VIDEO_VENDOR_DIR}/opus" "${CMAKE_BINARY_DIR}/opus" EXCLUDE_FROM_ALL)

# libwebm (BSD-3-Clause) — build mkvparser static sources directly
add_library(vulcania_libwebm STATIC
  "${VIDEO_VENDOR_DIR}/libwebm/mkvparser/mkvparser.cc"
  "${VIDEO_VENDOR_DIR}/libwebm/mkvparser/mkvreader.cc"
)
target_include_directories(vulcania_libwebm PUBLIC
  "${VIDEO_VENDOR_DIR}/libwebm"
)

# dav1d (BSD-2-Clause) is built with Meson and linked via DAV1D_PREFIX
set(DAV1D_PREFIX "" CACHE PATH "Path to installed static dav1d prefix (include/ + lib/)")
if(NOT DAV1D_PREFIX)
  message(FATAL_ERROR "Set -DDAV1D_PREFIX=<path> pointing to static dav1d build")
endif()

find_library(DAV1D_LIB
  NAMES dav1d libdav1d
  PATHS "${DAV1D_PREFIX}/lib" "${DAV1D_PREFIX}/lib64"
  NO_DEFAULT_PATH
  REQUIRED
)

add_library(vulcania_video SHARED
  src/api.cpp
  src/audio/audio.cpp
  src/demux/demux.cpp
  src/video/video.cpp
)

target_include_directories(vulcania_video PRIVATE
  "${CMAKE_CURRENT_SOURCE_DIR}"
  "${CMAKE_CURRENT_SOURCE_DIR}/src"
  "${DAV1D_PREFIX}/include"
  "${VIDEO_VENDOR_DIR}/opus/include"
  "${VIDEO_VENDOR_DIR}/libwebm"
)

target_link_libraries(vulcania_video PRIVATE
  "${DAV1D_LIB}"
  opus
  vulcania_libwebm
)

set_target_properties(vulcania_video PROPERTIES
  OUTPUT_NAME "vulcania_video"
  C_VISIBILITY_PRESET hidden
  CXX_VISIBILITY_PRESET hidden
)
