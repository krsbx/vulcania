/**
 * @vulcania/image — async image decoding over SDL3_image using a background
 * worker thread, keeping GPU texture uploads strictly on the main thread.
 */
export {
  decodeImageAsync,
  loadImageTextureAsync,
  terminateImageWorker,
} from "./workers/index.ts";
export type { WorkerRequest, WorkerResponse } from "./workers/index.ts";
