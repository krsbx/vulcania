/**
 * Called with the absolute path of every project file a load imports
 * (each file the hooks give a `?v=N`). The dev server watches exactly
 * these files.
 */
export interface OnProjectFile {
  (path: string): void;
}
