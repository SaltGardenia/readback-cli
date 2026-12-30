// Scaffold for CLI-12. Not connected. No behaviour yet.
// Task: https://github.com/stellar-readback/readback-cli/blob/main/ROADMAP.md#m2-complete-reading
// What belongs here: the lines for the fee, the memo and the limits of a transaction.
// Refactor first: `Printer` in `src/show.ts` is private. Move it to its own file in this folder, so that each part of the output has one file.
// The data comes from core (CORE-14). There is no copy of its type here, because core does not export it yet.

import type { Line } from "stellar-readback";

/** The parts, in the order of the output. */
export interface ConditionLines {
  fee: Line[];
  /** Never empty. A transaction with no memo has a line that says so, because an exchange can need one. */
  memo: Line[];
  /** Never empty. A transaction with no time limit has a line that says so. */
  time: Line[];
  /** Ledger limits, sequence rules and extra signers. Empty if the transaction has none. */
  other: Line[];
}
