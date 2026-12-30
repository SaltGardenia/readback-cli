import { text as readAll } from "node:stream/consumers";
import { UsageError } from "./text.ts";

/**
 * The transaction for `readback show`: the argument, or standard input for `-` or for a pipe with no argument.
 * The caller must look for a secret in the text, because it did not come with the arguments.
 */
export async function readInput(positionals: readonly string[], stdin: NodeJS.ReadStream): Promise<string> {
  const [argument, ...more] = positionals;
  if (more.length > 0) throw new UsageError("Give one transaction.");
  if (argument !== undefined && argument !== "-") return argument;
  const text = argument === undefined && stdin.isTTY ? "" : await readAll(stdin);
  if (text.trim() === "") throw new UsageError("Give one transaction, as an argument or through standard input.");
  return text;
}
