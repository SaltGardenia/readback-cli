// Scaffold for CLI-3 and CLI-4. Not connected. No behaviour yet.
// Task: https://github.com/stellar-readback/readback-cli/blob/main/ROADMAP.md#m1-correct-and-honest-results
// What belongs here: the search for a secret in the arguments, before a command starts.
// Refactor first: the check for a secret key is in `src/show.ts` now, after `src/main.ts` read the arguments. Move it here.
// CLI-18 uses the same functions for the text from standard input.

export type SecretKind = "secret_key" | "recovery_words";

/**
 * Planned function. It looks at all arguments, because a person can forget the quotes around recovery words. The
 * result never has the text of the secret, so that no message can repeat it.
 *
 * `hasSeedPhrase` and `hasSecretKey` in `readback-web/lib/input.ts` have the rules. The rules must be the same.
 *
 * Open question: two copies of one safety rule can become different. A shared function in core is a new public
 * export, so a person must decide.
 */
export type FindSecret = (args: readonly string[]) => SecretKind | null;
