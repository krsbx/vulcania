/**
 * @vulcania/devtools — the developer umbrella apps install alongside the
 * toolkit: the FFI setup helpers (dylib download/unpack, moved from
 * tools/devtools) and the live inspector (`inspect(app)` — node:http +
 * SSE widget tree, selection highlight, frame graph). Packing/building
 * lives in @vulcania/build, not here.
 */
export { nodeDetail, type NodeDetail } from "./inspect/detail.ts";
export {
  inspect,
  type InspectHandle,
  type InspectOptions,
} from "./inspect/server.ts";
export { snapshotWindow } from "./inspect/snapshot.ts";
export {
  type InspectableApp,
  type InspectableWindow,
  type SnapshotNode,
  type TreeSnapshot,
  type WindowSnapshot,
} from "./inspect/types.ts";

// FFI setup — moved from tools/devtools, code unchanged.
export { setupFfiCopy } from "./ffi/core/setup.ts";
export {
  getLibraryAssetLink,
  resolveAssetSuffixes,
  type LibraryTarget,
} from "./ffi/core/shared.ts";
export { downloadFile } from "./ffi/downloader.ts";
export { getReleases } from "./ffi/release/index.ts";
export { unpack } from "./ffi/unpack.ts";

// Local platform/library vocabulary — the ffi setup's own copies; build
// keeps its own under tools/build/src/pack.
export { Architecture, Library, Platform } from "./shared/enums.ts";
export {
  resolveArchitecture,
  resolveAssetExtension,
  resolvePlatform,
} from "./shared/utils.ts";
