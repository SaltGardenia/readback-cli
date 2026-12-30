import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { hiddenPath, pathName, PHRASE_WORDS } from "./paths.ts";
import { UsageError } from "./text.ts";

/** `place` says where the person gave the path. A message uses it when it must not repeat the path. */
export function readBytes(path: string, place = "a file"): Uint8Array {
  try {
    return readFileSync(path);
  } catch {
    throw new UsageError(`Cannot read the file: ${pathName(path, place)}`);
  }
}

export const readText = (path: string, place?: string): string => new TextDecoder().decode(readBytes(path, place));

/** The result of a file function, or null if the system refuses the path. The error of the system repeats the path. */
function attempt<T>(read: () => T): T | null {
  try {
    return read();
  } catch {
    return null;
  }
}

/** Every .json file in the given files and folders, in a fixed order. `placeOf` names the place of each given path. */
export function jsonFiles(paths: string[], placeOf = (index: number): string => `path ${index + 1}`): string[] {
  const found: string[] = [];
  // Many arguments can be recovery words without quotes. One of them alone looks like a simple name.
  const nameOf = (path: string, place: string): string =>
    paths.length >= PHRASE_WORDS && !/[./\\]/.test(path) ? hiddenPath(place) : pathName(path, place);
  const visit = (path: string, given: boolean, place: string): void => {
    const info = attempt(() => statSync(path, { throwIfNoEntry: false }));
    if (!info) {
      if (given) throw new UsageError(`Cannot find ${nameOf(path, place)}`);
      return;
    }
    if (info.isDirectory()) {
      const all = attempt(() => readdirSync(path));
      if (!all) throw new UsageError(`Cannot read the folder: ${nameOf(path, place)}`);
      const names = all.filter((n) => !n.startsWith(".") && n !== "node_modules").sort();
      for (const name of names) visit(join(path, name), false, place);
    } else if (given || path.endsWith(".json")) {
      found.push(path);
    }
  };
  paths.forEach((path, index) => { visit(path, true, placeOf(index)); });
  return [...new Set(found)];
}
