export const ImageWorkerOp = {
  LoadFile: "load-file",
  LoadMemory: "load-memory",
  LoadSizedSvg: "load-sized-svg",
  SaveFile: "save-file",
  LoadAnimation: "load-animation",
  ProbeFormat: "probe-format",
} as const;

export type ImageWorkerOp = (typeof ImageWorkerOp)[keyof typeof ImageWorkerOp];

export const ImageSaveFormat = {
  Avif: "avif",
  Bmp: "bmp",
  Cur: "cur",
  Gif: "gif",
  Ico: "ico",
  Jpg: "jpg",
  Png: "png",
} as const;

export type ImageSaveFormat =
  (typeof ImageSaveFormat)[keyof typeof ImageSaveFormat];

export const ImageProbeFormat = {
  Avif: "avif",
  Bmp: "bmp",
  Gif: "gif",
  Ico: "ico",
  Jpg: "jpg",
  Jxl: "jxl",
  Png: "png",
  Qoi: "qoi",
  Svg: "svg",
  Tif: "tif",
  Webp: "webp",
} as const;

export type ImageProbeFormat =
  (typeof ImageProbeFormat)[keyof typeof ImageProbeFormat];
