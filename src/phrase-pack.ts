// Scaffold for CLI-16 and CLI-17. Not connected. No behaviour yet.
// Task: https://github.com/stellar-readback/readback-cli/blob/main/ROADMAP.md#m3-reviews-quality-and-browsers
// What belongs here: the phrase pack for `readback show`, and the check of its form.
// Refactor first: move `readPack` from `src/show.ts` to this file.

import type { PhrasePack } from "stellar-readback";

/** One incorrect value. `path` is, for example, ["intents", "Send tokens", "title"]. */
export interface PackIssue {
  path: string[];
  message: string;
}

/** Planned function. The command stops with exit code 2 before the first output if the pack is not correct. */
export type CheckPack = (value: unknown) => { ok: true; pack: PhrasePack } | { ok: false; issues: PackIssue[] };

/**
 * CLI-16. Open question: where does the full English pack come from? A copy in this package can become old. A package
 * for `readback-labels` is a new dependency, so a person must decide.
 */
export type DefaultPack = () => PhrasePack;
