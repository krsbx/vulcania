export { Architecture, Library, Platform } from "../../../shared/enums.ts";

export const LibraryRelativeDir = {
  Windows: "../lib",
  Linux: "../lib",
  MacOS: "../../Resources/lib",
} as const;

export type LibraryRelativeDir =
  (typeof LibraryRelativeDir)[keyof typeof LibraryRelativeDir];

export const WorkerRelativeDir = {
  Windows: "../workers",
  Linux: "../workers",
  MacOS: "../../Resources/workers",
} as const;

export type WorkerRelativeDir =
  (typeof WorkerRelativeDir)[keyof typeof WorkerRelativeDir];
