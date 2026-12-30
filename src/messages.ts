// Scaffold for CLI-15. Not connected. No behaviour yet.
// Task: https://github.com/stellar-readback/readback-cli/blob/main/ROADMAP.md#m3-reviews-quality-and-browsers
// What belongs here: all fixed text of `readback show`, in three languages. The text of help and errors stays where it is.
// `src/show.ts` has this text now. The phrase pack has the text for calls, so it does not belong here.

export type Locale = "en" | "es" | "fr";

/** One key for each fixed text that `src/show.ts` prints now. The new cautions and conditions add their own keys. */
export interface ShowMessages {
  from: (source: string) => string;
  feeFrom: (payer: string) => string;
  operation: (position: number, type: string, source: string | null) => string;
  contract: string;
  asset: string;
  function: string;
  rawCall: string;
  unverified: string;
  omitted: (count: number) => string;
  unshownItems: (count: number) => string;
  creation: string;
  permissionFrom: (authorizer: string | null) => string;
  expires: (ledger: number) => string;
  addressNotSigned: string;
  failed: string;
  labelsAreStatements: string;
  /** Core gives this text in English (`OperationView.note`). Select the text by the case, not by the English words. */
  notAContractCall: string;
}

/** The type check fails if a language has a missing text. */
export type AllMessages = Record<Locale, ShowMessages>;

/** Planned function. It gives English for each other locale. */
export type SelectMessages = (locale: string) => ShowMessages;
