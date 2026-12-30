import { parseArgs, type ParseArgsConfig } from "node:util";
import { UsageError } from "./text.ts";

const codeOf = (error: unknown): unknown => (error instanceof Error && "code" in error ? error.code : undefined);

/** `parseArgs` with messages that never repeat what the person typed, because it can be a secret. */
export function readArguments<const T extends ParseArgsConfig>(config: T): ReturnType<typeof parseArgs<T>> {
  const names = Object.keys(config.options ?? {});
  const known = names.map((name) => `--${name}`).join(", ");
  try {
    return parseArgs(config);
  } catch (error) {
    switch (codeOf(error)) {
      case "ERR_PARSE_ARGS_UNKNOWN_OPTION":
        throw new UsageError(`This command does not know one of the options. It has these options: ${known}.`);
      case "ERR_PARSE_ARGS_UNEXPECTED_POSITIONAL":
        throw new UsageError(`This command needs an option before each value. It has these options: ${known}.`);
      case "ERR_PARSE_ARGS_INVALID_OPTION_VALUE": {
        const name = names.find((option) => new RegExp(`--${option}(?![\\w-])`).test((error as Error).message));
        throw new UsageError(`${name === undefined ? "An option" : `--${name}`} has a missing or incorrect value. Use --help for more.`);
      }
      default:
        throw error;
    }
  }
}
