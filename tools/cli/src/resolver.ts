import type { Architecture, Platform } from "@vulcania/build";

export function formatTargetDirName(
  platform: Platform,
  arch: Architecture
): `${Platform}-${Architecture}` {
  return `${platform}-${arch}`;
}
