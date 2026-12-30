// PRD R3, R4, R12, S6, S8: `readback show` with contracts from an RPC server
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { Keypair } from "@stellar/stellar-sdk";
import { en } from "stellar-readback";
import { describe, expect, it, onTestFinished } from "vitest";
import {
  account, addr, ALICE, APP, authEntry, BOB, CAROL, credentials, document, envelope, feeBump, fnSpec, i128, invocationJson, invokeOp, type Json,
  legacyPreimage, preimageWithAddress, TESTNET, TOKEN, USDC, USDC_ISSUER, USDC_SAC, vecOf,
} from "../../../readback-core/tests/helpers/build.ts";
import { FakeLedger, type Params, wasmWithSpec } from "../../../readback-core/tests/helpers/fake-ledger.ts";
import { folder, NO_SERVER, readback } from "../helpers/cli.ts";
import { serve } from "../helpers/server.ts";

const APP_WASM = wasmWithSpec([fnSpec("pay_all", [["from", "address"], ["amounts", vecOf("i128")]])]);
const TOKEN_WASM = wasmWithSpec([fnSpec("transfer", [["from", "address"], ["to", "muxed_address"], ["amount", "i128"]])]);
const HASH = "ab".repeat(32);

const APP_RULE: Record<string, Json> = { pay_all: { intent: "Pay a list", fields: [{ path: ["amounts", 0], label: "First amount" }, { path: ["from"], label: "From" }] } };
const TOKEN_RULE: Record<string, Json> = { transfer: { intent: "Send tokens", auth: ["from"], fields: [
  { path: ["amount"], label: "Amount", format: "amount", token: { self: true } }, { path: ["to"], label: "Recipient" }, { path: ["from"], label: "From" },
] } };

const payAll = (...amounts: number[]) => ({ contract: APP, fn: "pay_all", args: [addr(ALICE), { vec: amounts.map(i128) }] as Json[] });
const send = (from = ALICE) => ({ contract: TOKEN, fn: "transfer", args: [addr(from), addr(BOB), i128(250_000_000)] as Json[] });

async function setUp() {
  const { ledger, url } = await serve();
  const app = ledger.code(APP_WASM);
  const token = ledger.code(TOKEN_WASM);
  ledger.instance(APP, { wasm: app }, 100).instance(TOKEN, { wasm: token }, 100);
  ledger.instance(USDC_SAC, "stellar_asset", 100, [{ key: { symbol: "METADATA" }, val: { map: [{ key: { symbol: "name" }, val: { string: USDC } }] } }]);
  ledger.results["decimals"] = { u32: 7 };
  ledger.results["symbol"] = { string: "POOL" };
  const files = folder({ "app.json": document(APP_RULE, app), "token.json": document(TOKEN_RULE, token) });
  const show = (input: string, ...more: string[]) => readback("show", input, "--rpc-url", url, "--descriptors", files, ...more);
  return { ledger, url, show, files };
}

describe("a described call", () => {
  it("shows the sentence, the contract, the fields and the raw call", async () => {
    const { show } = await setUp();
    const run = await show(envelope([invokeOp({ ...send(), contract: USDC_SAC })]));
    expect(run.code).toBe(0);
    for (const part of [USDC_SAC, "transfer", `25 USDC:${USDC_ISSUER}`, ALICE, BOB, "250000000"]) expect(run.stdout).toContain(part);
    expect(run.stdout.indexOf(`Send 25 USDC:${USDC_ISSUER} to ${BOB}`)).toBeGreaterThanOrEqual(0);
    expect(run.stdout).not.toMatch(/unverified/i); // the asset is proved by its hash
  });

  it("marks the name and scale that the token contract gives, with its contract ID (CLI-8)", async () => {
    const { show } = await setUp();
    const run = await show(envelope([invokeOp(send())]));
    expect(run.code).toBe(0);
    const shortToken = `${TOKEN.slice(0, 4)}…${TOKEN.slice(-4)}`;
    expect(run.stdout).toContain("25 POOL");
    expect(run.stdout).toContain(`25 POOL (unverified, ${shortToken})`);
    expect(run.stdout).toContain(TOKEN);
    expect(run.stdout).toMatch(/^.*25 POOL.*unverified.*$/m); // on the same line as the amount
  });

  it("shows a caution for list items that have no label", async () => {
    const { show } = await setUp();
    const run = await show(envelope([invokeOp(payAll(1, 2, 987654321))]));
    expect(run.stdout).toContain("Pay a list");
    expect(run.stdout).toMatch(/caution/i);
    expect(run.stdout).toMatch(/^.*caution.*\b2\b.*$/im);
    expect(run.stdout).toContain("987654321");
    expect((await show(envelope([invokeOp(payAll(1))]))).stdout).not.toMatch(/caution/i);
  });

  it("--json has the same facts", async () => {
    const { show } = await setUp();
    const run = await show(envelope([invokeOp(payAll(1, 2, 3))]), "--json");
    expect(JSON.parse(run.stdout)).toMatchObject({ operations: [{ invocation: { described: true, intent: "Pay a list", unshownItems: 2 } }] });
  });

  it("--locale uses the phrase pack for the sentence, the labels and the reasons", async () => {
    const { show, files } = await setUp();
    const pack = { ...en, locale: "xx", intents: { "Send tokens": { title: "Zend", sentence: "Zend {Amount} naar {Recipient}" } }, labels: { Recipient: "Ontvanger" }, reasons: { ...en.reasons, no_descriptor: "Geen uitleg" } };
    const locale = join(folder({ "xx.json": JSON.stringify(pack) }), "xx.json");
    const shortToken = `${TOKEN.slice(0, 4)}…${TOKEN.slice(-4)}`;
    expect((await show(envelope([invokeOp(send())]), "--locale", locale)).stdout).toMatch(
      new RegExp(`Zend 25 POOL \\(unverified, ${shortToken}\\) naar ${BOB}[\\s\\S]*Ontvanger`),
    );
    expect(files).not.toBe("");
    expect((await show(envelope([invokeOp({ ...send(), fn: "mint" })]), "--locale", locale)).stdout).toContain("Geen uitleg");
  });
});

describe("a call that is not described", () => {
  it("shows the reason and every argument, and no label", async () => {
    const { show, url } = await setUp();
    const run = await show(envelope([invokeOp({ ...payAll(1), args: [addr(ALICE)] })]));
    expect(run.code).toBe(0);
    expect(run.stdout).toContain(en.reasons.argument_mismatch);
    expect(run.stdout).not.toMatch(/Pay a list|First amount/);
    const without = await readback("show", envelope([invokeOp(send())]), "--rpc-url", url);
    expect(without.stdout).toContain(en.reasons.no_descriptor);
    expect(without.stdout).toContain("250000000");
  });

  it("a label file with errors is not used, and the output says so", async () => {
    const { url } = await setUp();
    const bad = folder({ "bad.json": document(TOKEN_RULE).replace('"version":1', '"version":1,"version":1') });
    const run = await readback("show", envelope([invokeOp(send())]), "--rpc-url", url, "--descriptors", bad);
    expect(run.stderr).toContain("bad.json");
    expect(run.stdout).not.toContain("Send tokens");
  });
});

describe("permissions", () => {
  it("shows the account, the last ledger and the tree", async () => {
    const { show } = await setUp();
    const tree = invocationJson({ ...payAll(1), children: [send(CAROL)] });
    const run = await show(envelope([invokeOp(payAll(1), [authEntry(credentials.v2(CAROL, 4242), tree)])]));
    expect(run.stdout).toMatch(new RegExp(`Permission from ${CAROL}[\\s\\S]*4242[\\s\\S]*25 POOL`));
  });

  it("an entry signed alone: with the address, and the old type without it", async () => {
    const { show } = await setUp();
    const named = await show(preimageWithAddress(ALICE, invocationJson(send()), 4242));
    expect(named.code).toBe(0);
    expect(named.stdout).toMatch(new RegExp(`${ALICE}[\\s\\S]*25 POOL`));
    const old = await show(legacyPreimage(invocationJson(send())));
    expect(old.stdout).toContain(en.reasons.legacy_preimage);
    expect(old.stdout).not.toContain("25 POOL");
    expect(old.stdout).toMatch(/signature does not cover/i);
  });

  it("prints delegate accounts below the main authorizer (CLI-14)", async () => {
    const { show } = await setUp();
    const dave = account(4);
    const creds: Json = {
      address_with_delegates: {
        address_credentials: { address: ALICE, nonce: "7", signature_expiration_ledger: 5000, signature: "void" },
        delegates: [
          { address: BOB, signature: "void", nested_delegates: [{ address: dave, signature: "void", nested_delegates: [] }] },
          { address: CAROL, signature: "void", nested_delegates: [] },
        ],
      },
    };
    const run = await show(envelope([invokeOp(send(), [authEntry(creds, invocationJson(send()))])]));
    expect(run.code).toBe(0);
    const perm = run.stdout.slice(run.stdout.indexOf(`Permission from ${ALICE}`));
    expect(perm).toContain(BOB);
    expect(perm).toContain(CAROL);
    expect(perm).toContain(dave);
  });

  it("an entry for the other network is incorrect use", async () => {
    const { show } = await setUp();
    const run = await show(preimageWithAddress(ALICE, invocationJson(send()), 4242, TESTNET));
    expect(run.code).toBe(2);
    expect(run.stderr).toMatch(/network/i);
  });
});

describe("a transaction hash", () => {
  it("a transaction that failed says so before the sentence", async () => {
    const { show, ledger } = await setUp();
    ledger.ran(HASH, envelope([invokeOp(send())]), 500, "FAILED");
    const run = await show(HASH, "--hash");
    expect(run.code).toBe(0);
    expect(run.stdout).toMatch(/failed[\s\S]*Send 25 POOL/i);
    expect((await show(HASH, "--hash", "--json")).all).toMatch(/failed/i);
  });

  it("a transaction that ran does not say failed", async () => {
    const { show, ledger } = await setUp();
    ledger.ran(HASH, feeBump([invokeOp(send())], ALICE, CAROL), 500, "SUCCESS");
    const run = await show(HASH, "--hash");
    expect(run.stdout).toContain("25 POOL");
    expect(run.stdout).toContain(CAROL);
    expect(run.stdout).not.toMatch(/failed/i);
  });

  it("a contract that changed after the transaction is raw (PRD R12)", async () => {
    const { show, ledger } = await setUp();
    ledger.ran(HASH, envelope([invokeOp(send())]), 99, "SUCCESS"); // the instance changed at ledger 100
    const run = await show(HASH, "--hash");
    expect(run.stdout).toContain(en.reasons.state_changed_since);
    expect(run.stdout).not.toContain("25 POOL");
  });

  it("a hash that the server does not have gives exit code 2", async () => {
    const { show } = await setUp();
    const run = await show(HASH, "--hash");
    expect(run.code).toBe(2);
    expect(run.stderr).toContain("does not have this transaction");
  });

  it.each<[string, (key: string) => string]>([
    ["lower case", (key) => key],
    ["upper case", (key) => key.toUpperCase()],
    ["with spaces around it", (key) => ` ${key}\n`],
  ])("without --hash, a raw private key is not sent and not repeated: %s", async (_name, change) => {
    const { show, ledger } = await setUp();
    const key = Buffer.from(Keypair.random().rawSecretKey()).toString("hex");
    for (const more of [[], ["--json"]]) {
      const run = await show(change(key), ...more);
      expect(run.code).toBe(2);
      expect(run.stdout).toBe("");
      expect(run.stderr).toContain("--hash");
      expect(run.stderr).toMatch(/private key/i);
      expect(run.all.toLowerCase()).not.toContain(key);
    }
    expect(ledger.requests).toEqual([]);
  });

  it("--hash refuses text that is not a hash, and a secret key gets its own warning", async () => {
    const { show, ledger } = await setUp();
    expect((await show(envelope([invokeOp(send())]), "--hash")).code).toBe(2);
    expect((await show(HASH.slice(1), "--hash")).code).toBe(2);
    const secret = await show(Keypair.random().secret(), "--hash");
    expect(secret.code).toBe(2);
    expect(secret.stderr).toContain("looks like a secret key");
    expect(ledger.requests).toEqual([]);
  });
});

it("sends no pasted transaction and no argument to the server (PRD S6)", async () => {
  const { show, ledger } = await setUp();
  const text = envelope([invokeOp(send())]);
  expect((await show(text)).stdout).toContain("25 POOL");
  expect(ledger.requests.length).toBeGreaterThan(0);
  const sent = ledger.requests.map(({ params }) => {
    const { keys = [], transaction = "" } = params as { keys?: string[]; transaction?: string };
    expect(transaction).not.toBe(text);
    return [...keys, transaction].map((item) => Buffer.from(item, "base64").toString("hex")).join(" ");
  }).join(" ");
  for (const secret of ["01".repeat(32), "02".repeat(32)]) expect(sent).not.toContain(secret);
});

it("a secret key in a sentence or with spaces is not repeated", async () => {
  const { show, ledger } = await setUp();
  const secret = Keypair.random().secret();
  for (const input of [` ${secret} `, `my key is ${secret}`]) {
    const run = await show(input);
    expect(run.code).toBe(2);
    expect(run.all).not.toContain(secret);
  }
  expect(ledger.requests).toEqual([]);
});

it("recovery words make no RPC request and warn to clear terminal history (CLI-4)", async () => {
  const { show, ledger } = await setUp();
  const words = "legal winner thank year wave sausage worth useful legal winner thank yellow";
  const run = await show(words);
  expect(run.code).toBe(2);
  expect(run.stdout).toBe("");
  expect(run.stderr).toMatch(/recovery words/i);
  expect(run.stderr).toMatch(/history of this terminal/i);
  for (const word of words.split(" ")) expect(run.all.toLowerCase()).not.toContain(word);
  expect(ledger.requests).toEqual([]);
});

it("an invalid phrase pack fails with exit 2 and empty stdout before printing or calling RPC (CLI-17)", async () => {
  const { show, ledger } = await setUp();
  const badPack = folder({
    "no-title.json": JSON.stringify({
      locale: "en",
      name: "English",
      reviewed: false,
      intents: { "Send tokens": { sentence: "Send {Amount} to {Recipient}" } },
      labels: en.labels,
      reasons: en.reasons,
    }),
  });
  const run = await show(envelope([invokeOp(send())]), "--locale", join(badPack, "no-title.json"));
  expect(run.code).toBe(2);
  expect(run.stdout).toBe("");
  expect(run.stderr.trim()).not.toBe("");
  expect(run.stderr).not.toMatch(/Unexpected error/i);
  expect(run.stderr.trim().split("\n")).toHaveLength(1);
  expect(ledger.requests).toEqual([]);
});

describe("network errors, token source failures and wrong network (CLI-5, CLI-6, CLI-11)", () => {
  async function customServer(handler: (body: { id: unknown; method: string; params: Params }) => { status?: number; json: object }): Promise<string> {
    const server = createServer((req, res) => {
      let raw = "";
      req.on("data", (chunk: Buffer) => { raw += chunk.toString(); });
      req.on("end", () => {
        const parsed = JSON.parse(raw) as { id: unknown; method: string; params: Params };
        const reply = handler(parsed);
        res.statusCode = reply.status ?? 200;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify(reply.json));
      });
    });
    await new Promise<void>((resolve) => { server.listen(0, "127.0.0.1", resolve); });
    onTestFinished(() => new Promise<void>((resolve) => { server.closeAllConnections(); server.close(() => { resolve(); }); }));
    return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  }

  it("prints the raw call and the network error with exit code 2 when the server is unreachable (CLI-5)", async () => {
    const tx = envelope([invokeOp(send())]);
    const textRun = await readback("show", tx, "--rpc-url", NO_SERVER);
    expect(textRun.code).toBe(2);
    expect(textRun.stderr.trim()).not.toBe("");
    for (const part of [TOKEN, "transfer", ALICE, BOB, "250000000"]) expect(textRun.stdout).toContain(part);

    const jsonRun = await readback("show", tx, "--rpc-url", NO_SERVER, "--json");
    expect(jsonRun.code).toBe(2);
    expect(jsonRun.stderr.trim()).not.toBe("");
    expect(JSON.parse(jsonRun.stdout)).toMatchObject({
      source: ALICE,
      operations: [{ invocation: { contract: TOKEN, functionName: "transfer", described: false } }],
    });
    expect(jsonRun.stdout).toContain("250000000");
  });

  it("says when a token scale request fails (CLI-6)", async () => {
    const ledger = new FakeLedger();
    const token = ledger.code(TOKEN_WASM);
    ledger.instance(TOKEN, { wasm: token }, 100);
    const files = folder({ "token.json": document(TOKEN_RULE, token) });
    const url = await customServer((body) => {
      if (body.method === "simulateTransaction") return { status: 500, json: { error: "down" } };
      return { json: ledger.reply(body) };
    });

    const run = await readback("show", envelope([invokeOp(send())]), "--rpc-url", url, "--descriptors", files);
    expect(run.stdout).toContain("250000000 (raw units)");
    expect(run.stdout).toMatch(/scale|token/i);
    expect(run.stdout).toMatch(/could not|failed/i);
  });

  it("stops with exit code 2 naming both networks when --rpc-url is for another network (CLI-11)", async () => {
    const ledger = new FakeLedger();
    const url = await customServer((body) => {
      if (body.method === "getNetwork") return { json: { jsonrpc: "2.0", id: body.id, result: { passphrase: TESTNET, protocolVersion: 25 } } };
      return { json: ledger.reply(body) };
    });

    const wrong = await readback("show", envelope([invokeOp(send())]), "--rpc-url", url);
    expect(wrong.code).toBe(2);
    expect(wrong.stderr).toMatch(/public|mainnet/i);
    expect(wrong.stderr).toMatch(/testnet/i);

    const right = await readback("show", envelope([invokeOp(send())]), "--rpc-url", url, "--network", "testnet");
    expect(right.code).toBe(0);
  });
});
