import type { App } from "@vulcania/app";
import {
  inspect,
  type InspectHandle,
  type InspectOptions,
} from "@vulcania/devtools";

export function inspectVulcania(
  app: App,
  options: InspectOptions
): InspectHandle {
  return inspect(app, options);
}
