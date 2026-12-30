import { StrKey } from "@stellar/stellar-sdk";

// These rules are the same as in readback-web/lib/input.ts. Change both together.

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

/**
 * True when an argument of the command is a secret key or has one inside it. This includes the value of
 * `--option=value`, and a key that spaces divide into more than one argument.
 */
export function hasSecretKey(args: readonly string[]): boolean {
  return args.some((arg) => isKey(arg) || isKey(arg.slice(arg.indexOf("=") + 1)) || containsKey(arg))
    || containsKey(args.join(" "));
}
