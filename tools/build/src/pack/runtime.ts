import { execFile } from "node:child_process";
import { promisify } from "node:util";

/**
 * Runs a program with an argument array and no shell, so file paths need no
 * quoting (a `$` or quote in a path stays literal).
 */
export const execFileAsync = promisify(execFile);
