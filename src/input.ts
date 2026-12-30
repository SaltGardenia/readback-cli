// Scaffold for CLI-18. Not connected. No behaviour yet.
// Task: https://github.com/stellar-readback/readback-cli/blob/main/ROADMAP.md#m3-reviews-quality-and-browsers
// What belongs here: the choice between the argument and standard input for `readback show`.
// The text goes through the same checks for a secret and a hash in both cases.

export type InputSource = { kind: "argument"; text: string } | { kind: "stdin" };

/**
 * Planned function. `-` selects standard input.
 *
 * Open question: a run in CI can have a pipe with no data. Is a pipe with no `-` sufficient, or must the person
 * always write `-`? Both forms are in the task.
 */
export type ChooseInput = (argument: string | undefined, stdinIsTerminal: boolean) => InputSource | null;
