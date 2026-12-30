// Scaffold for CLI-7, CLI-9 and CLI-19. Not connected. No behaviour yet.
// Task: https://github.com/stellar-readback/readback-cli/blob/main/ROADMAP.md#m1-correct-and-honest-results
// What belongs here: the facts that a person must know about a call. This file has the decision, not the text.
// The text is in `src/messages.ts`. `readback-web` has its own cautions in `lib/present.ts`: the two must agree.

/** CLI-9. It needs the address at `auth` from core (CORE-8). */
export type Payer =
  /** The address that approves is the source of the operation. */
  | { kind: "source" }
  | { kind: "different"; payer: string; source: string }
  /** The rule has no `auth`. Do not say who pays. */
  | { kind: "not_known" };

export type Caution =
  | { kind: "payer"; payer: string; source: string }
  /**
   * CLI-9. Open question: a receiver that is not the source is normal in a transfer. The CLI does not know which
   * label means "receiver". Does the label file need a mark for this field? That changes the standard form.
   */
  | { kind: "receiver"; receiver: string; source: string }
  /** CLI-7. The numbers come from core (CORE-4 and CORE-5). Each number is more than 0. */
  | { kind: "unshown_members" | "unshown_items" | "omitted_parameters"; count: number }
  /** CLI-19. The web task (WEB-23) decides the rules. `label` is the label of the field. */
  | { kind: "extreme_value"; fact: "zero" | "no_practical_limit" | "in_the_past"; label: string };
