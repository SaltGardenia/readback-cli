import { MuxedAccount, StrKey } from "@stellar/stellar-sdk";
import type { InvocationView } from "stellar-readback";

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
  /** Planned for CLI-19 (depends on WEB-23). */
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

/** Computes all cautions and accurate gap counts for one described call (CLI-7, CLI-9). */
export function callCautions(view: InvocationView, operationSource?: string): Caution[] {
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
  return cautions;
}
