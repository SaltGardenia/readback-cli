import { formatDuration, formatTimestamp, type Line, type SignerKeyView, type TransactionConditions } from "stellar-readback";
import type { ShowMessages } from "../messages.ts";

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

export function formatSigner(key: SignerKeyView): string {
  if (key.kind === "signed_payload") return `${key.address} (${key.account}, payload ${key.payload})`;
  return key.address;
}

function formatTime(seconds: string): string {
  return formatTimestamp(BigInt(seconds)) ?? seconds;
}

/** Converts transaction conditions into display lines using localized labels. `now` is null for a transaction that already ran. */
export function formatConditions(conditions: TransactionConditions, msg: ShowMessages, now: number | null = null): ConditionLines {
  const fee: Line[] = [
    { label: msg.feeMax, value: `${conditions.fee.maximumXlm} XLM` },
  ];
  if (conditions.fee.inner !== undefined && conditions.fee.innerXlm !== undefined) {
    fee.push({ label: msg.feePayer, value: conditions.fee.payer });
    fee.push({ label: msg.feeInner, value: `${conditions.fee.innerXlm} XLM` });
  }

  let memo: Line[];
  switch (conditions.memo.kind) {
    case "none":
      memo = [{ label: msg.memoLabel, value: msg.memoNone }];
      break;
    case "text":
      memo = [{ label: msg.memoText, value: conditions.memo.text }];
      break;
    case "id":
      memo = [{ label: msg.memoId, value: conditions.memo.id }];
      break;
    case "hash":
      memo = [{ label: msg.memoHash, value: conditions.memo.hash }];
      break;
    case "return":
      memo = [{ label: msg.memoReturn, value: conditions.memo.hash }];
      break;
  }

  const time: Line[] = [];
  if (conditions.time.notBefore === null && conditions.time.notAfter === null) {
    time.push({ label: msg.timeLabel, value: msg.noTimeLimit });
  } else {
    if (conditions.time.notBefore !== null) time.push({ label: msg.notBefore, value: formatTime(conditions.time.notBefore) });
    if (conditions.time.notAfter !== null) {
      const over = now !== null && BigInt(conditions.time.notAfter) * 1000n < BigInt(now);
      time.push({ label: msg.notAfter, value: `${formatTime(conditions.time.notAfter)}${over ? ` (${msg.timeIsOver})` : ""}` });
    }
  }

  const other: Line[] = [];
  if (conditions.ledgers.first !== null) other.push({ label: msg.ledgerFirst, value: String(conditions.ledgers.first) });
  if (conditions.ledgers.before !== null) other.push({ label: msg.ledgerBefore, value: String(conditions.ledgers.before) });
  if (conditions.sequence.minimum !== null) other.push({ label: msg.seqMinimum, value: conditions.sequence.minimum });
  if (conditions.sequence.minimumAge !== "0") {
    other.push({ label: msg.seqMinimumAge, value: formatDuration(BigInt(conditions.sequence.minimumAge)) });
  }
  if (conditions.sequence.minimumLedgerGap > 0) {
    other.push({ label: msg.seqLedgerGap, value: String(conditions.sequence.minimumLedgerGap) });
  }
  for (const signer of conditions.extraSigners) {
    other.push({ label: msg.extraSigner, value: formatSigner(signer) });
  }

  return { fee, memo, time, other };
}
