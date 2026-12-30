// CLI-10: read review files, show draft status, and name a project only for listed contracts
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  addr, ALICE, APP, authEntry, BOB, credentials, document, envelope, fnSpec, i128, invocationJson, invokeOp, OTHER_TOKEN, TOKEN,
} from "../../../readback-core/tests/helpers/build.ts";
import { wasmWithSpec } from "../../../readback-core/tests/helpers/fake-ledger.ts";
import { folder, readback } from "../helpers/cli.ts";
import { serve } from "../helpers/server.ts";

async function setUp() {
  const tokenWasm = wasmWithSpec([fnSpec("transfer", [["from", "address"], ["to", "address"], ["amount", "i128"]])]);
  const appWasm = wasmWithSpec([fnSpec("ping", [["who", "address"]])]);
  const { ledger, url } = await serve();
  const tokenHash = ledger.code(tokenWasm);
  const appHash = ledger.code(appWasm);
  ledger.instance(TOKEN, { wasm: tokenHash }, 100);
  ledger.instance(OTHER_TOKEN, { wasm: tokenHash }, 100);
  ledger.instance(APP, { wasm: appHash }, 100);
  ledger.results["decimals"] = { u32: 7 };
  ledger.results["symbol"] = { string: "POOL" };

  const root = folder();
  const descriptors = join(root, "descriptors");
  const reviews = join(root, "reviews");
  mkdirSync(descriptors);
  mkdirSync(reviews);

  writeFileSync(join(descriptors, `${tokenHash}.json`), document({
    transfer: {
      intent: "Send tokens",
      auth: ["from"],
      fields: [
        { path: ["amount"], label: "Amount", format: "amount", token: { self: true } },
        { path: ["to"], label: "Recipient" },
        { path: ["from"], label: "From" },
      ],
    },
  }, tokenHash));
  writeFileSync(join(descriptors, `${appHash}.json`), document({
    ping: { intent: "Ping contract", fields: [{ path: ["who"], label: "Account" }] },
  }, appHash));
  writeFileSync(join(reviews, `${tokenHash}.json`), JSON.stringify({
    wasm_hash: tokenHash,
    name: "Example pool",
    contracts: [TOKEN],
    status: "draft",
    source: { url: "https://example.com/src" },
  }));

  return { url, descriptors, reviews };
}

const send = (contract: string) => ({ contract, fn: "transfer", args: [addr(ALICE), addr(BOB), i128(10_000_000)] });

describe("the source of the labels (CLI-10)", () => {
  it("a contract in the list of the review shows the name of the project and draft status", async () => {
    const { url, descriptors, reviews } = await setUp();
    const tx = envelope([invokeOp(send(TOKEN))]);
    for (const extra of [[], ["--reviews", reviews]]) {
      const run = await readback("show", tx, "--rpc-url", url, "--descriptors", descriptors, ...extra);
      expect(run.code).toBe(0);
      expect(run.stdout).toContain("Example pool");
      expect(run.stdout).toMatch(/draft/i);
      expect(run.stdout).not.toMatch(/another contract/i);
    }
  });

  it("a contract that is not in the list does not show that it belongs to the project", async () => {
    const { url, descriptors } = await setUp();
    const tx = envelope([invokeOp(send(OTHER_TOKEN))]);
    const run = await readback("show", tx, "--rpc-url", url, "--descriptors", descriptors);
    expect(run.code).toBe(0);
    expect(run.stdout).not.toContain("Example pool");
    expect(run.stdout).toMatch(/same code|another contract/i);
    expect(run.stdout).toMatch(/draft/i);
  });

  it("a call with no review file shows no name", async () => {
    const { url, descriptors } = await setUp();
    const tx = envelope([invokeOp({ contract: APP, fn: "ping", args: [addr(ALICE)] })]);
    const run = await readback("show", tx, "--rpc-url", url, "--descriptors", descriptors);
    expect(run.code).toBe(0);
    expect(run.stdout).toContain("Ping contract");
    expect(run.stdout).not.toContain("Example pool");
  });

  it("a draft status is shown for each described call, also in a permission", async () => {
    const { url, descriptors } = await setUp();
    const tree = invocationJson({ ...send(TOKEN), children: [send(OTHER_TOKEN)] });
    const tx = envelope([invokeOp(send(TOKEN), [authEntry(credentials.v2(ALICE, 5000), tree)])]);
    const run = await readback("show", tx, "--rpc-url", url, "--descriptors", descriptors);
    expect(run.code).toBe(0);
    const permPart = run.stdout.slice(run.stdout.indexOf("Permission from"));
    expect(permPart).toContain("Example pool");
    expect(permPart).toMatch(/same code|another contract/i);
    expect(permPart).toMatch(/draft/i);
  });
});
