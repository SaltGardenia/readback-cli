// Scaffold for CLI-13. Not connected. No behaviour yet.
// Task: https://github.com/stellar-readback/readback-cli/blob/main/ROADMAP.md#m2-complete-reading
// What belongs here: the sentence and the lines of a classic operation.
// The data comes from core (CORE-15 and CORE-16). There is no copy of its type here, because core does not export it yet.

import type { Line } from "stellar-readback";

/**
 * Open question: does core make the sentence with a phrase pack, or does each app make it? CORE-15 has the same
 * question. If core makes it, this file has only the lines.
 */
export interface OperationText {
  sentence: string;
  /** The accounts, the asset with its issuer, and the amount. An address is always complete. */
  lines: Line[];
  /** For an operation that can give away the account: `accountMerge` and `setOptions`. */
  caution?: string;
}
