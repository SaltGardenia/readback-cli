import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { UsageError } from "./text.ts";

export function readBytes(path: string): Uint8Array {
  try {
    return readFileSync(path);
  } catch {
    throw new UsageError(`Cannot read the file ${path}`);
  }
}

export const readText = (path: string): string => new TextDecoder().decode(readBytes(path));

/** Every .json file in the given files and folders, in a fixed order. */
export function jsonFiles(paths: string[]): string[] {
  const found: string[] = [];
  const visit = (path: string, given: boolean): void => {
    const info = statSync(path, { throwIfNoEntry: false });
    if (!info) {
      if (given) throw new UsageError(`Cannot find ${path}`);
      return;
    }
    if (info.isDirectory()) {
      const names = readdirSync(path).filter((n) => !n.startsWith(".") && n !== "node_modules").sort();
      for (const name of names) visit(join(path, name), false);
    } else if (given || path.endsWith(".json")) {
      found.push(path);
    }
  };
  for (const path of paths) visit(path, true);
  return [...new Set(found)];
}
