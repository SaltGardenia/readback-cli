export const PHRASE_WORDS = 12; // the shortest list of recovery words

/**
 * True when a text has the form of a path and cannot be a secret or a transaction. A person can put a key, recovery
 * words or a transaction where a path belongs, also with a character missing. These have a very long part or many
 * words. The exception is `<Wasm hash>.json` or `.wasm`, the normal names of a label file and a Wasm file.
 */
function looksLikePath(text: string): boolean {
  if (/^[\w-]{1,30}$/.test(text)) return true; // a simple name, for example `descriptors`
  if (!/[./\\]/.test(text) || text.trim().split(/\s+/).length >= PHRASE_WORDS) return false;
  if (text.length > 100 && /^[A-Za-z0-9+/=\s]+$/.test(text)) return false; // base64
  return !/[A-Za-z0-9+=]{40,}/.test(text.replace(/(?<![0-9a-z])[0-9a-f]{64}\.(?:json|wasm)$/i, ""));
}

/** For a message in place of a path. `place` says where the person gave it, for example "path 2". */
export const hiddenPath = (place: string): string => `${place} (not shown, because it can be a secret)`;

/** The name of a path for a message. */
export const pathName = (path: string, place: string): string => (looksLikePath(path) ? path : hiddenPath(place));
