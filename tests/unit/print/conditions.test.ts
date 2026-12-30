// CLI-12: readback show prints fee, memo, time limits, ledger limits, sequence rules and extra signers
import { xdr } from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";
import { ALICE, BOB, CAROL, type Json, paymentOp } from "../../../../readback-core/tests/helpers/build.ts";
import { NO_SERVER, readback } from "../../helpers/cli.ts";

const HASH = "ab".repeat(32);

function makeTx(txOverrides: Record<string, Json> = {}): string {
  return xdr.TransactionEnvelope.fromJson({
    tx: {
      tx: {
        source_account: ALICE,
        fee: 100,
        seq_num: "1",
        cond: "none",
        memo: "none",
        operations: [paymentOp(BOB, "10000000")],
        ext: "v0",
        ...txOverrides,
      },
      signatures: [],
    },
  }).toXdr("base64");
}

function makeFeeBump(outerFee: string, innerFee: number, feeSource = CAROL): string {
  return xdr.TransactionEnvelope.fromJson({
    tx_fee_bump: {
      tx: {
        fee_source: feeSource,
        fee: outerFee,
        inner_tx: {
          tx: {
            tx: {
              source_account: ALICE,
              fee: innerFee,
              seq_num: "1",
              cond: "none",
              memo: "none",
              operations: [paymentOp(BOB, "10000000")],
              ext: "v0",
            },
            signatures: [],
          },
        },
        ext: "v0",
      },
      signatures: [],
    },
  }).toXdr("base64");
}

describe("the conditions (CLI-12)", () => {
  it("prints each type of memo", async () => {
    const textRun = await readback("show", makeTx({ memo: { text: "invoice-42" } }), "--rpc-url", NO_SERVER);
    expect(textRun.code).toBe(0);
    expect(textRun.stdout).toContain("invoice-42");

    const maxU64 = "18446744073709551615";
    const idRun = await readback("show", makeTx({ memo: { id: maxU64 } }), "--rpc-url", NO_SERVER);
    expect(idRun.code).toBe(0);
    expect(idRun.stdout).toContain(maxU64);

    const hashRun = await readback("show", makeTx({ memo: { hash: HASH } }), "--rpc-url", NO_SERVER);
    expect(hashRun.code).toBe(0);
    expect(hashRun.stdout).toContain(HASH);

    const returnRun = await readback("show", makeTx({ memo: { return: HASH } }), "--rpc-url", NO_SERVER);
    expect(returnRun.code).toBe(0);
    expect(returnRun.stdout).toContain(HASH);
    expect(returnRun.stdout).not.toBe(hashRun.stdout);
  });

  it("a transaction with no memo says so", async () => {
    const run = await readback("show", makeTx({ memo: "none" }), "--rpc-url", NO_SERVER);
    expect(run.code).toBe(0);
    expect(run.stdout).toMatch(/no memo/i);
  });

  it("a fee-bump transaction shows the outer fee, inner fee and who pays it", async () => {
    const run = await readback("show", makeFeeBump("500000", 200, CAROL), "--rpc-url", NO_SERVER);
    expect(run.code).toBe(0);
    expect(run.stdout).toContain(CAROL);
    expect(run.stdout).toContain("0.05 XLM");
    expect(run.stdout).toContain("0.00002 XLM");
  });

  it("a transaction with no time limit says so, and time limits are printed when set", async () => {
    const noLimit = await readback("show", makeTx({ cond: "none" }), "--rpc-url", NO_SERVER);
    expect(noLimit.code).toBe(0);
    expect(noLimit.stdout).toMatch(/no time limit/i);

    const limited = await readback("show", makeTx({ cond: { time: { min_time: "1700000000", max_time: "1700003600" } } }), "--rpc-url", NO_SERVER);
    expect(limited.code).toBe(0);
    expect(limited.stdout).not.toMatch(/no time limit/i);
    expect(limited.stdout).toContain("2023-11-14");
  });

  it("prints ledger limits, sequence rules and extra signers when set", async () => {
    const extraKey = xdr.SignerKey.signerKeyTypeEd25519(new Uint8Array(32).fill(2)).toJson() as Json;
    const tx = makeTx({
      cond: {
        v2: {
          time_bounds: null,
          ledger_bounds: { min_ledger: 100, max_ledger: 200 },
          min_seq_num: "50",
          min_seq_age: "3600",
          min_seq_ledger_gap: 10,
          extra_signers: [extraKey],
        },
      },
    });
    const run = await readback("show", tx, "--rpc-url", NO_SERVER);
    expect(run.code).toBe(0);
    expect(run.stdout).toContain("100");
    expect(run.stdout).toContain("200");
    expect(run.stdout).toContain("50");
    expect(run.stdout).toContain(BOB);
  });

  it("a memo with control characters cannot change the terminal", async () => {
    const env = xdr.TransactionEnvelope.fromXdr(makeTx(), "base64") as xdr.TransactionEnvelope;
    if (env.type !== "envelopeTypeTx") throw new Error("expected v1 envelope");
    const { tx } = env.v1;
    const updated = new xdr.Transaction({
      sourceAccount: tx.sourceAccount,
      fee: tx.fee,
      seqNum: tx.seqNum,
      cond: tx.cond,
      memo: xdr.Memo.memoText(new Uint8Array([0x1b, 0x5b, 0x32, 0x4a, 0x68, 0x69])),
      operations: tx.operations,
      ext: tx.ext,
    });
    const encoded = xdr.TransactionEnvelope.envelopeTypeTx(new xdr.TransactionV1Envelope({ tx: updated, signatures: [] })).toXdr("base64");
    const run = await readback("show", encoded, "--rpc-url", NO_SERVER);
    expect(run.code).toBe(0);
    // eslint-disable-next-line no-control-regex
    expect(run.stdout).not.toMatch(/\u001b/);
  });
});
