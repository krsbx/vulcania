#!/usr/bin/env bash
set -euo pipefail

# Build libVulcania_video.{dylib,so} from full checkouts of
# vendor/video/{dav1d,opus,libwebm}.
#
# Requires: meson, ninja, cmake, C/C++ compiler.
# Usage:
#   bash vendor/video/shim/build.sh
#   VULCANIA_VIDEO_BUILD_DIR=out/video bash vendor/video/shim/build.sh

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
VIDEO_VENDOR_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
BUILD_ROOT="${VULCANIA_VIDEO_BUILD_DIR:-$VIDEO_VENDOR_DIR/build}"

DAV1D_SRC="$VIDEO_VENDOR_DIR/dav1d"
DAV1D_BUILD="$BUILD_ROOT/dav1d-build"
DAV1D_PREFIX="$BUILD_ROOT/dav1d-prefix"
SHIM_BUILD="$BUILD_ROOT/shim-build"

if [[ ! -f "$DAV1D_SRC/meson.build" ]]; then
  echo "error: vendor/video/dav1d appears sparse-checked-out (missing meson.build)." >&2
  echo "Disable sparse checkout first:" >&2
  echo "  git -C vendor/video/dav1d sparse-checkout disable" >&2
  echo "  git -C vendor/video/opus sparse-checkout disable" >&2
  echo "  git -C vendor/video/libwebm sparse-checkout disable" >&2
  exit 1
fi

echo "==> Building static dav1d..."
meson setup "$DAV1D_BUILD" "$DAV1D_SRC" \
  --default-library=static \
  --buildtype=release \
  --libdir=lib \
  -Denable_tools=false \
  -Denable_tests=false \
  --prefix="$DAV1D_PREFIX"
ninja -C "$DAV1D_BUILD" install

echo "==> Building libVulcania_video..."
cmake -S "$SCRIPT_DIR" -B "$SHIM_BUILD" \
  -DCMAKE_BUILD_TYPE=Release \
  -DDAV1D_PREFIX="$DAV1D_PREFIX"
cmake --build "$SHIM_BUILD" --config Release

echo "==> Done. Artifact in $SHIM_BUILD"
