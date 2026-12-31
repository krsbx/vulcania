/**
 * @vulcania/image — async image decoding, saving, probing, and animation
 * loading over SDL3_image using a background worker thread, keeping GPU
 * texture uploads strictly on the main thread.
 */
export {
  decodeImageAsync,
  decodeImageFromMemoryAsync,
  decodeSizedSvgAsync,
  ImageProbeFormat,
  ImageSaveFormat,
  ImageWorkerOp,
  loadAnimationAsync,
  loadImageTextureAsync,
  loadImageTextureFromMemoryAsync,
  probeImageFormatAsync,
  saveImageAsync,
  terminateImageWorker,
} from "./workers/index.ts";
export type {
  AnimationHandle,
  IoStreamHandle,
  SaveImageOptions,
  SurfaceHandle,
  WorkerRequest,
  WorkerResponse,
} from "./workers/index.ts";
