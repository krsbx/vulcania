#!/usr/bin/env node

import { CommandLineParser } from "@rushstack/ts-command-line";
import { DownloadVulcaniaAction } from "./download.ts";
import { PackVulcaniaAction } from "./pack.ts";

export class VulcaniaAction extends CommandLineParser {
  public constructor() {
    super({
      toolFilename: "vulcania",
      toolDescription:
        "Vulcania CLI — download pre-built FFI, start development vulcania hot-reload, build vulcania package",
    });

    this.addAction(new DownloadVulcaniaAction());
    this.addAction(new PackVulcaniaAction());
  }

  protected override async onExecuteAsync(): Promise<void> {
    await super.onExecuteAsync();
  }
}

new VulcaniaAction().executeAsync();
