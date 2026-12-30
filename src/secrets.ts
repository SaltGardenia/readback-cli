import { StrKey } from "@stellar/stellar-sdk";

// These rules are the same as in readback-web/lib/input.ts. Change both together. `secretCases` of core tests both.

export const PHRASE_WORDS = 12; // the shortest list of recovery words

const COMMANDS = new Set(["init", "check", "show", "help"]);

const lettersOf = (text: string): string => text.replace(/[^A-Za-z0-9+/=]/g, "");

/** The full text has the form of a key. It can have a typing error, so its checksum is not important. */
const isKey = (text: string): boolean => /^(?:S[A-Z2-7]{55}|s[a-z2-7]{55})$/.test(lettersOf(text));

/**
 * A key is inside a longer text, or signs such as / divide it. A transaction can have the same letters by chance, so
 * the checksum must be correct.
 * The look-ahead also finds keys that start inside a different match.
 */
const containsKey = (text: string): boolean =>
  [...text.replace(/[^A-Za-z0-9]/g, "").matchAll(/(?=(S[A-Z2-7]{55}|s[a-z2-7]{55}))/g)]
    .some(([, key = ""]) => StrKey.isValidEd25519SecretSeed(key.toUpperCase()));

/** True for a run of 12 words or more, with or without numbers in front of them. */
export function hasSeedPhrase(text: string): boolean {
  let run = 0;
  for (const token of text.split(/[\s,;|-]+/)) {
    const word = token.replace(/^\d+[.):]*/, "").replace(/^\P{L}+|\P{L}+$/gu, "");
    if (word === "") continue;
    run = /^[\p{L}\p{M}]{2,12}$/u.test(word) ? run + 1 : 0;
    if (run >= PHRASE_WORDS) return true;
  }
  return false;
}

/**
 * True when an argument of the command is a secret key or has one inside it. This includes the value of
 * `--option=value`, and a key that spaces divide into more than one argument.
 */
export function hasSecretKey(args: readonly string[]): boolean {
  return args.some((arg) => isKey(arg) || isKey(arg.slice(arg.indexOf("=") + 1)) || containsKey(arg))
    || containsKey(args.join(" "));
}

/**
 * True when an argument has 12 or more recovery words, including numbered lists, hyphen-joined forms
 * such as `./legal-winner-...`, `--option=value`, or words split across separate arguments.
 */
export function hasRecoveryWords(args: readonly string[]): boolean {
  if (args.some((arg) => hasSeedPhrase(arg) || hasSeedPhrase(arg.slice(arg.indexOf("=") + 1)))) return true;
  const start = args[0] !== undefined && COMMANDS.has(args[0]) ? 1 : 0;
  const words = args.slice(start).filter((arg) => !arg.startsWith("-"));
  return hasSeedPhrase(words.join(" "));
}
