/** Bad command-line input: printed with a `--help` hint, exit code 2 */
export class UsageError extends Error {
  public constructor(
    message: string,
    public readonly command?: string
  ) {
    super(message);
  }
}
