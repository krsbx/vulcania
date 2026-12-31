/**
 * vulcania — umbrella runtime package re-exporting @vulcania/app and
 * @vulcania/widgets (which includes @vulcania/core).
 *
 * Subpath exports (`vulcania/audio`, `vulcania/tessellation`, `vulcania/layout`,
 * `vulcania/animation`, `vulcania/paint`, `vulcania/fonts`, `vulcania/gpu`,
 * `vulcania/image`, `vulcania/interactions`, `vulcania/bindings`) expose the lower layers directly.
 */
export * from "@vulcania/app";
export * from "@vulcania/widgets";
