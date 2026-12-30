import { hasSeedPhrase, PHRASE_WORDS } from "./secrets.ts";

export { PHRASE_WORDS };

/** True when a path segment looks like a hex or base32 key divided by signs such as `-`. */
function hasDividedKey(text: string): boolean {
  for (const segment of text.split(/[/\\]/)) {
    const joined = segment.replace(/[-_:\s.]+/g, "");
    if (/[0-9a-f]{40,}/i.test(joined) || /(?:S[A-Z2-7]{40,}|s[a-z2-7]{40,})/.test(joined)) return true;
  }
  return false;
}

/**
 * True when a text has the form of a path and cannot be a secret or a transaction. A person can put a key, recovery
 * words or a transaction where a path belongs, also with a character missing or signs between parts. These have a
 * very long part or many words. The exception is `<Wasm hash>.json` or `.wasm`, the normal names of a label file and
 * a Wasm file.
 */
function looksLikePath(text: string): boolean {
  if (/^[\w-]{1,30}$/.test(text)) return true; // a simple name, for example `descriptors`
  if (hasSeedPhrase(text)) return false;
  if (!/[./\\]/.test(text) || text.trim().split(/\s+/).length >= PHRASE_WORDS) return false;
  if (text.length > 100 && /^[A-Za-z0-9+/=\s]+$/.test(text)) return false; // base64
  const rest = text.replace(/(?<![0-9a-z])[0-9a-f]{64}\.(?:json|wasm)$/i, "");
  return !/[A-Za-z0-9+=]{40,}/.test(rest) && !hasDividedKey(rest);
}

/** For a message in place of a path. `place` says where the person gave it, for example "path 2". */
export const hiddenPath = (place: string): string => `${place} (not shown, because it can be a secret)`;

/** The name of a path for a message. */
export const pathName = (path: string, place: string): string => (looksLikePath(path) ? path : hiddenPath(place));
