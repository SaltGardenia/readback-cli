// CLI-17 (phrase pack validation) and CLI-16 (default full English pack)
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { en } from "stellar-readback";
import { describe, expect, it } from "vitest";
import {
  addr, ALICE, APP, document, envelope, fnSpec, i128, invokeOp, type Json, struct, structSpec, TOKEN, udt, vecOf,
} from "../../../readback-core/tests/helpers/build.ts";
import { wasmWithSpec } from "../../../readback-core/tests/helpers/fake-ledger.ts";
import { folder, NO_SERVER, paymentXdr, readback } from "../helpers/cli.ts";
import { serve } from "../helpers/server.ts";
import { defaultPack } from "../../src/phrase-pack.ts";

const LABELS_ENGLISH = new URL("../../../readback-labels/phrases/en.json", import.meta.url);

function basePack(): Record<string, unknown> {
  return {
    locale: "en",
    name: "English",
    reviewed: false,
    intents: structuredClone(en.intents),
    labels: structuredClone(en.labels),
    reasons: structuredClone(en.reasons),
  };
}

async function runWithPack(pack: Record<string, unknown>) {
  const dir = folder({ "pack.json": JSON.stringify(pack) });
  return readback("show", paymentXdr(), "--locale", join(dir, "pack.json"), "--rpc-url", NO_SERVER);
}

describe("a phrase pack", () => {
  it("a valid pack succeeds", async () => {
    const run = await runWithPack(basePack());
    expect(run.code).toBe(0);
    expect(run.stdout).not.toBe("");
  });

  it("a pack with no title gives exit code 2, one clear message and no other output", async () => {
    const pack = basePack();
    pack["intents"] = { "Send tokens": { sentence: "Send {Amount} to {Recipient}" } };
    const run = await runWithPack(pack);
    expect(run.code).toBe(2);
    expect(run.stdout).toBe("");
    expect(run.stderr.trim()).not.toBe("");
    expect(run.stderr).not.toMatch(/Unexpected error/i);
    expect(run.stderr.trim().split("\n")).toHaveLength(1);
  });

  it("a label that is not text is refused", async () => {
    const pack = basePack();
    pack["labels"] = { Amount: 42 };
    const run = await runWithPack(pack);
    expect(run.code).toBe(2);
    expect(run.stdout).toBe("");
    expect(run.stderr.trim()).not.toBe("");
    expect(run.stderr).not.toMatch(/Unexpected error/i);
  });

  it("a missing reason is refused", async () => {
    const pack = basePack();
    const reasons = { ...(en.reasons as Record<string, unknown>) };
    Reflect.deleteProperty(reasons, "no_descriptor");
    pack["reasons"] = reasons;
    const run = await runWithPack(pack);
    expect(run.code).toBe(2);
    expect(run.stdout).toBe("");
    expect(run.stderr.trim()).not.toBe("");
    expect(run.stderr).not.toMatch(/Unexpected error/i);
  });

  it("a sentence that is not text is refused", async () => {
    const pack = basePack();
    pack["intents"] = { "Send tokens": { title: "Send tokens", sentence: 123 } };
    const run = await runWithPack(pack);
    expect(run.code).toBe(2);
    expect(run.stdout).toBe("");
    expect(run.stderr.trim()).not.toBe("");
    expect(run.stderr).not.toMatch(/Unexpected error/i);
  });
});

describe("the default pack (CLI-16)", () => {
  // CI checks out readback-labels. If this fails, copy the change of phrases/en.json to src/default-pack.ts.
  it.skipIf(!existsSync(LABELS_ENGLISH))("is the same as phrases/en.json of readback-labels", () => {
    expect(defaultPack()).toEqual(JSON.parse(readFileSync(LABELS_ENGLISH, "utf8")));
  });

  it("a lending pool call with no --locale uses the sentence from the full English pack", async () => {
    const wasm = wasmWithSpec([
      structSpec("Request", [["amount", "i128"], ["request_type", "u32"]]),
      fnSpec("submit", [["from", "address"], ["requests", vecOf(udt("Request"))]]),
    ]);
    const { ledger, url } = await serve();
    const hash = ledger.code(wasm);
    ledger.instance(APP, { wasm: hash }, 100);
    ledger.results["decimals"] = { u32: 7 };
    ledger.results["symbol"] = { string: "POOL" };
    const fields: Json[] = [
      { path: ["from"], label: "Account" },
      { path: ["requests", 0, "request_type"], label: "Action 1", format: "enum", values: { "0": "Supply", "4": "Borrow" } },
      { path: ["requests", 0, "amount"], label: "Amount 1", format: "amount", token: { self: true } },
    ];
    const files = folder({ "pool.json": document({ submit: { intent: "Use a lending pool", fields } }, hash) });
    const req = struct({ amount: i128(100_000_000), request_type: { u32: 0 } });
    const tx = envelope([invokeOp({ contract: APP, fn: "submit", args: [addr(ALICE), { vec: [req] }] })]);

    const run = await readback("show", tx, "--rpc-url", url, "--descriptors", files);
    expect(run.code).toBe(0);
    expect(run.stdout).toContain("Use a lending pool. Action 1: Supply 10 POOL");
  });

  it("a swap call with no --locale uses Swap tokens from the full English pack (CORE-23)", async () => {
    const wasm = wasmWithSpec([
      fnSpec("swap", [["amount_in", "i128"], ["min_out", "i128"]]),
    ]);
    const { ledger, url } = await serve();
    const hash = ledger.code(wasm);
    ledger.instance(TOKEN, { wasm: hash }, 100);
    ledger.results["decimals"] = { u32: 7 };
    ledger.results["symbol"] = { string: "POOL" };
    const files = folder({
      "swap.json": document({
        swap: {
          intent: "Swap tokens",
          fields: [
            { path: ["amount_in"], label: "You pay", format: "amount", token: { self: true } },
            { path: ["min_out"], label: "Min. received", format: "amount", token: { self: true } },
          ],
        },
      }, hash),
    });
    const tx = envelope([invokeOp({ contract: TOKEN, fn: "swap", args: [i128(100_000_000), i128(90_000_000)] })]);

    const run = await readback("show", tx, "--rpc-url", url, "--descriptors", files);
    expect(run.code).toBe(0);
    expect(run.stdout).toMatch(/Swap 10 POOL.*for at least 9 POOL/);
  });
});
