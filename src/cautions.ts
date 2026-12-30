import { MuxedAccount, StrKey } from "@stellar/stellar-sdk";
import type { InvocationView, Line } from "stellar-readback";

/** Who approves a described call, compared against the operation source (CLI-9). */
export type Payer =
  /** The address that approves is the source of the operation. */
  | { kind: "source" }
  | { kind: "different"; payer: string; source: string }
  /** The rule has no `auth`, or there is no operation source to compare against. */
  | { kind: "not_known" };

export type Caution =
  | { kind: "payer"; payer: string; source: string }
  | { kind: "unshown_members" | "unshown_items" | "omitted_parameters"; count: number }
  /** A fact about a value. `readback-web/lib/facts.ts` has the same rules. */
  | { kind: "extreme_value"; fact: "zero" | "no_practical_limit" | "in_the_past"; label: string };

function baseAccount(address: string): string {
  if (StrKey.isValidMed25519PublicKey(address)) {
    return MuxedAccount.fromAddress(address, "0").baseAccount().accountId();
  }
  return address;
}

/** Compares `view.authAddress` with the operation source. Never guesses when `auth` is absent. */
export function payerOf(view: InvocationView, operationSource?: string): Payer {
  if (!view.described || view.authAddress === undefined || operationSource === undefined) {
    return { kind: "not_known" };
  }
  if (baseAccount(view.authAddress) === baseAccount(operationSource)) return { kind: "source" };
  return { kind: "different", payer: view.authAddress, source: operationSource };
}

/** Facts about the values of one field. `now` is null for a transaction that already ran. */
function lineFacts(line: Line, now: number | null): Caution[] {
  const found: Caution[] = [];
  if (line.extreme === "zero") found.push({ kind: "extreme_value", fact: "zero", label: line.label });
  if (line.extreme === "largest") found.push({ kind: "extreme_value", fact: "no_practical_limit", label: line.label });
  if (now !== null && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(line.value) && Date.parse(line.value) < now) {
    found.push({ kind: "extreme_value", fact: "in_the_past", label: line.label });
  }
  return found;
}

/** Computes all cautions and accurate gap counts for one described call (CLI-7, CLI-9, CLI-19). */
export function callCautions(view: InvocationView, operationSource?: string, now: number | null = null): Caution[] {
  if (!view.described) return [];
  const cautions: Caution[] = [];
  const payer = payerOf(view, operationSource);
  if (payer.kind === "different") {
    cautions.push({ kind: "payer", payer: payer.payer, source: payer.source });
  }
  const unlabelledParams = view.omitted - (view.outsideFields ?? 0);
  if (unlabelledParams > 0) cautions.push({ kind: "omitted_parameters", count: unlabelledParams });
  if (view.unshownMembers !== undefined && view.unshownMembers > 0) {
    cautions.push({ kind: "unshown_members", count: view.unshownMembers });
  }
  if (view.unshownItems !== undefined && view.unshownItems > 0) {
    cautions.push({ kind: "unshown_items", count: view.unshownItems });
  }
  return [...cautions, ...view.fields.flatMap((line) => lineFacts(line, now))];
}
