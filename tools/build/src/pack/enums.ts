export { Architecture, Library, Platform } from "../../../shared/enums.ts";

export const LibraryPathResolution = {
  Windows: "../lib",
  Linux: "../lib",
  MacOS: "../../Resources/lib",
} as const;

export type LibraryPathResolution =
  (typeof LibraryPathResolution)[keyof typeof LibraryPathResolution];
