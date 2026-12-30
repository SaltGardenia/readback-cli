// CLI-7 (counts) and CLI-9 (different payer); CLI-19 (extreme values) remains todo
import { describe, expect, it } from "vitest";
import {
  addr, ALICE, APP, BOB, CAROL, document, envelope, fnSpec, i128, invokeOp, type Json, struct, structSpec, TOKEN, udt, vecOf,
} from "../../../readback-core/tests/helpers/build.ts";
import { wasmWithSpec } from "../../../readback-core/tests/helpers/fake-ledger.ts";
import { folder, readback } from "../helpers/cli.ts";
import { serve } from "../helpers/server.ts";

describe("counts (CLI-7)", () => {
  it("a hidden struct member is counted", async () => {
    const wasm = wasmWithSpec([
      structSpec("Order", [["amount", "i128"], ["receiver", "address"]]),
      fnSpec("submit", [["order", udt("Order")]]),
    ]);
    const { ledger, url } = await serve();
    const hash = ledger.code(wasm);
    ledger.instance(APP, { wasm: hash }, 100);
    const files = folder({
      "app.json": document({
        submit: { intent: "Submit order", fields: [{ path: ["order", "amount"], label: "Amount" }] },
      }, hash),
    });
    const tx = envelope([invokeOp({ contract: APP, fn: "submit", args: [struct({ amount: i128(500), receiver: addr(BOB) })] })]);
    const run = await readback("show", tx, "--rpc-url", url, "--descriptors", files);
    expect(run.code).toBe(0);
    expect(run.stdout).toMatch(/caution/i);
    expect(run.stdout).toMatch(/member|field/i);
    expect(run.stdout).toMatch(/\b1\b/);
  });

  it("a list that is shorter than the labels does not count a list position as a value", async () => {
    const wasm = wasmWithSpec([
      structSpec("Request", [["amount", "i128"], ["request_type", "u32"]]),
      fnSpec("submit", [["from", "address"], ["requests", vecOf(udt("Request"))]]),
    ]);
    const fields: Json[] = [{ path: ["from"], label: "Account" }];
    for (let i = 0; i < 8; i++) {
      fields.push({ path: ["requests", i, "request_type"], label: `Action ${i + 1}` });
      fields.push({ path: ["requests", i, "amount"], label: `Amount ${i + 1}` });
    }
    const { ledger, url } = await serve();
    const hash = ledger.code(wasm);
    ledger.instance(APP, { wasm: hash }, 100);
    const files = folder({ "pool.json": document({ submit: { intent: "Use a lending pool", fields } }, hash) });
    const req = struct({ amount: i128(100), request_type: { u32: 0 } });
    const tx = envelope([invokeOp({ contract: APP, fn: "submit", args: [addr(ALICE), { vec: [req] }] })]);

    const run = await readback("show", tx, "--rpc-url", url, "--descriptors", files);
    expect(run.code).toBe(0);
    expect(run.stdout).not.toMatch(/\+14 more in the raw call/i);
    expect(run.stdout).not.toMatch(/14 (values|parameters)/i);
  });
});

describe("the account that pays (CLI-9)", () => {
  async function setupToken() {
    const wasm = wasmWithSpec([
      fnSpec("transfer", [["from", "address"], ["to", "address"], ["amount", "i128"]]),
      fnSpec("donate", [["from", "address"], ["amount", "i128"]]),
    ]);
    const { ledger, url } = await serve();
    const hash = ledger.code(wasm);
    ledger.instance(TOKEN, { wasm: hash }, 100);
    ledger.results["decimals"] = { u32: 7 };
    ledger.results["symbol"] = { string: "POOL" };
    const files = folder({
      "token.json": document({
        transfer: {
          intent: "Send tokens",
          auth: ["from"],
          fields: [
            { path: ["amount"], label: "Amount", format: "amount", token: { self: true } },
            { path: ["to"], label: "Recipient" },
            { path: ["from"], label: "From" },
          ],
        },
        donate: {
          intent: "Donate tokens",
          fields: [
            { path: ["amount"], label: "Amount", format: "amount", token: { self: true } },
            { path: ["from"], label: "From" },
          ],
        },
      }, hash),
    });
    return { url, files };
  }

  it("the same account gives no caution", async () => {
    const { url, files } = await setupToken();
    const tx = envelope([invokeOp({ contract: TOKEN, fn: "transfer", args: [addr(ALICE), addr(BOB), i128(10_000_000)] })], ALICE);
    const run = await readback("show", tx, "--rpc-url", url, "--descriptors", files);
    expect(run.code).toBe(0);
    expect(run.stdout).not.toMatch(/caution/i);
  });

  it("a different account gives a caution with both addresses", async () => {
    const { url, files } = await setupToken();
    const tx = envelope([invokeOp({ contract: TOKEN, fn: "transfer", args: [addr(CAROL), addr(BOB), i128(10_000_000)] })], ALICE);
    const run = await readback("show", tx, "--rpc-url", url, "--descriptors", files);
    expect(run.code).toBe(0);
    expect(run.stdout).toMatch(/caution/i);
    expect(run.stdout).toMatch(new RegExp(`caution.*${CAROL}`, "i"));
    expect(run.stdout).toMatch(new RegExp(`caution.*${ALICE}`, "i"));
  });

  it("a rule with no auth does not say who pays", async () => {
    const { url, files } = await setupToken();
    const tx = envelope([invokeOp({ contract: TOKEN, fn: "donate", args: [addr(CAROL), i128(10_000_000)] })], ALICE);
    const run = await readback("show", tx, "--rpc-url", url, "--descriptors", files);
    expect(run.code).toBe(0);
    expect(run.stdout).not.toMatch(/caution/i);
  });
});

describe("extreme values", () => {
  it.todo("a minimum of 0");
  it.todo("the largest allowance");
  it.todo("a time in the past");
  it.todo("an end ledger in the past");
});
