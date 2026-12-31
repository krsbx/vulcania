export const AudioWorkerOp = {
  ParseWav: "parse-wav",
  GenerateTone: "generate-tone",
  LoadMixAudio: "load-mix-audio",
} as const;

export type AudioWorkerOp = (typeof AudioWorkerOp)[keyof typeof AudioWorkerOp];
