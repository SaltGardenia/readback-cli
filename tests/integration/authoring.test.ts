// The way of a developer: init, edit, check, and then readback-core uses the file (PRD R20, R21)
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Keypair } from "@stellar/stellar-sdk";
import { parseDescriptor, readInvocation, specFromWasm, validateDescriptor } from "stellar-readback";
import { describe, expect, it } from "vitest";
import { addr, ALICE, APP, BOB, fnSpec, i128, PUBLIC, vals, XLM_SAC } from "../../../readback-core/tests/helpers/build.ts";
import { wasmWithSpec } from "../../../readback-core/tests/helpers/fake-ledger.ts";
import { folder, NO_SERVER, readback } from "../helpers/cli.ts";
import { serve } from "../helpers/server.ts";

const WASM = wasmWithSpec([
  fnSpec("transfer", [["from", "address"], ["to", "address"], ["amount", "i128"]]), fnSpec("decimals", []), fnSpec("symbol", []),
  fnSpec("set_limit", [["limit", "u32"]]),
]);

async function draft() {
  const { ledger, url } = await serve();
  const hash = ledger.code(WASM);
  ledger.instance(APP, { wasm: hash });
  const file = join(folder(), "draft.json");
  const run = await readback("init", "--contract", APP, "--rpc-url", url, "--out", file);
  expect(run.code).toBe(0);
  return { ledger, url, hash, file, text: readFileSync(file, "utf8") };
}

describe("init --contract", () => {
  it("gives a file that core accepts for the same contract", async () => {
    const { text, hash } = await draft();
    const parsed = parseDescriptor(text);
    if (!parsed.ok) throw new Error(JSON.stringify(parsed.errors));
    expect(parsed.document.wasm_hashes).toEqual([hash]);
    expect(text).not.toContain('"auth"');
    const { valid, invalid } = validateDescriptor(parsed.document, specFromWasm(WASM) ?? []);
    expect(invalid).toEqual({});
    expect(valid).toContain("transfer");
  });

  it("core shows a call with the draft", async () => {
    const { text, hash } = await draft();
    const view = await readInvocation({ contract: APP, functionName: "transfer", args: vals(addr(ALICE), addr(BOB), i128(20_000_000)) }, {
      networkPassphrase: PUBLIC,
      resolver: {
        contract: async () => ({ kind: "wasm", wasmHash: hash, spec: specFromWasm(WASM) }),
        token: async () => [{ decimals: 7, symbol: "POOL", source: "curated" }],
      },
      descriptors: { find: async () => text },
    });
    if (!view.described) throw new Error(view.reason);
    expect(view.fields.map(({ value }) => value)).toEqual([ALICE, BOB, "2 POOL"]);
    expect(view.omitted).toBe(0);
  });

  it("a Stellar asset or a contract that does not exist gives exit code 2 and no file", async () => {
    const { ledger, url } = await serve();
    ledger.instance(XLM_SAC, "stellar_asset");
    for (const id of [XLM_SAC, APP]) expect((await readback("init", "--contract", id, "--rpc-url", url)).code).toBe(2);
  });
});

describe("check with the network", () => {
  it("compares the file with the contract", async () => {
    const { url, file, text } = await draft();
    expect((await readback("check", file, "--rpc-url", url)).code).toBe(0);
    writeFileSync(file, text.replace('"limit"', '"limits"'));
    const bad = await readback("check", file, "--rpc-url", url, "--json");
    expect(bad.code).toBe(1);
    expect(JSON.parse(bad.stdout)).toMatchObject({ ok: false });
    expect(bad.stdout).toContain("set_limit");
  });

  it("says which hash it could not compare, and does not ask for the network with --offline", async () => {
    const { ledger, url, file, text, hash } = await draft();
    writeFileSync(file, text.replaceAll(hash, "cd".repeat(32)));
    const run = await readback("check", file, "--rpc-url", url);
    expect(run.all).toContain("cd".repeat(32));
    const before = ledger.requests.length;
    expect((await readback("check", file, "--offline", "--rpc-url", url)).code).toBe(0);
    expect(ledger.requests).toHaveLength(before);
  });

  it("a network error gives exit code 2, not a pass", async () => {
    const { file } = await draft();
    expect((await readback("check", file, "--rpc-url", NO_SERVER)).code).toBe(2);
  });

  it("redacts a secret key inside a checked file or filename while keeping exit code 1 and FileReport JSON (CLI-26)", async () => {
    const { url, hash } = await draft();
    const secret = Keypair.random().secret();
    const hidden = secret.toLowerCase();
    const assertNoLeak = (output: string): void => {
      const compact = output.toLowerCase().replace(/\s/g, "");
      for (let start = 0; start + 12 <= hidden.length; start += 4) expect(compact).not.toContain(hidden.slice(start, start + 12));
    };

    const dir = folder({
      "bad-fn.json": JSON.stringify({
        version: 1,
        wasm_hashes: [hash],
        functions: { [secret]: { intent: "Send tokens", fields: [{ path: ["to"], label: "Recipient" }] } },
      }),
      [`${secret}.json`]: JSON.stringify({
        version: 1,
        wasm_hashes: [hash],
        functions: { transfer: { intent: "Send tokens", fields: [{ path: ["to"], label: "Recipient" }] } },
      }),
    });

    const textRun = await readback("check", dir, "--rpc-url", url);
    expect(textRun.code).toBe(1);
    assertNoLeak(textRun.all);

    const jsonRun = await readback("check", dir, "--rpc-url", url, "--json");
    expect(jsonRun.code).toBe(1);
    assertNoLeak(jsonRun.all);
    const parsed = JSON.parse(jsonRun.stdout) as {
      ok: boolean;
      files: { file: string; ok: boolean; checkedAgainst: string[]; notChecked: string[]; problems: unknown[] }[];
    };
    expect(parsed.ok).toBe(false);
    expect(parsed.files).toHaveLength(2);
    for (const file of parsed.files) {
      expect(file.ok).toBe(false);
      expect(typeof file.file).toBe("string");
      expect(Array.isArray(file.checkedAgainst)).toBe(true);
      expect(Array.isArray(file.notChecked)).toBe(true);
      expect(file.problems.length).toBeGreaterThan(0);
    }
  });
});
