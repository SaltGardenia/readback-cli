// Tests for readback-cli issues #16 through #21.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SEP_COMMIT, wasmHash } from "stellar-readback";
import { describe, expect, it } from "vitest";
import {
  addr, ALICE, APP, document, envelope, fnSpec, i128, invokeOp, type Json,
} from "../../../readback-core/tests/helpers/build.ts";
import { wasmWithSpec } from "../../../readback-core/tests/helpers/fake-ledger.ts";
import { folder, NO_SERVER, readback, ROOT } from "../helpers/cli.ts";
import { serve } from "../helpers/server.ts";

describe("readback-cli issues #16-#21", () => {
  it("#16: --version prints package version and SEP_COMMIT with exit 0 from another folder", async () => {
    const run = spawnSync(process.execPath, [join(ROOT, "dist/main.js"), "--version"], { cwd: tmpdir(), encoding: "utf8" });
    expect(run.status).toBe(0);
    expect(run.stdout).toContain("0.1.0");
    expect(run.stdout).toContain(SEP_COMMIT);

    const help = await readback("--help");
    expect(help.code).toBe(0);
    expect(help.stdout).toContain("--version");
  });

  it("#18: init --out accepts a folder and writes <wasm hash>.json without overwriting", async () => {
    const wasm = wasmWithSpec([fnSpec("go", [["amount", "i128"]])]);
    const hash = wasmHash(wasm);
    const dir = folder({ "contract.wasm": wasm });
    const outDir = folder({});

    const first = await readback("init", "--wasm", join(dir, "contract.wasm"), "--out", outDir);
    expect(first.code).toBe(0);
    const target = join(outDir, `${hash}.json`);
    expect(existsSync(target)).toBe(true);
    expect(first.stdout).toContain(target);

    const second = await readback("init", "--wasm", join(dir, "contract.wasm"), "--out", outDir);
    expect(second.code).toBe(2);
    expect(second.stderr).toMatch(/already exists/i);
  });

  it("#19: setOptions prints plain-word account flags followed by technical names in en/es/fr", async () => {
    const op: Json = {
      source_account: null,
      body: { set_options: { set_flags: 1 | 2, clear_flags: 4 | 8 } },
    };
    const tx = envelope([op], ALICE);
    const enRun = await readback("show", tx, "--rpc-url", NO_SERVER);
    expect(enRun.code).toBe(0);
    expect(enRun.stdout).toContain("Authorization required (auth_required)");
    expect(enRun.stdout).toContain("Authorization revocable (auth_revocable)");
    expect(enRun.stdout).toContain("Authorization immutable (auth_immutable)");
    expect(enRun.stdout).toContain("Clawback enabled (auth_clawback_enabled)");

    const esPack = new URL("../../../readback-labels/phrases/es.json", import.meta.url);
    if (existsSync(esPack)) {
      const esRun = await readback("show", tx, "--locale", esPack.pathname, "--rpc-url", NO_SERVER);
      expect(esRun.code).toBe(0);
      expect(esRun.stdout).toContain("Autorización revocable (auth_revocable)");
    }
    const frPack = new URL("../../../readback-labels/phrases/fr.json", import.meta.url);
    if (existsSync(frPack)) {
      const frRun = await readback("show", tx, "--locale", frPack.pathname, "--rpc-url", NO_SERVER);
      expect(frRun.code).toBe(0);
      expect(frRun.stdout).toContain("Autorisation révocable (auth_revocable)");
    }
  });

  it("#20: check reports labelled function count, excludes __*, and reports offline unknown", async () => {
    const wasm = wasmWithSpec([
      fnSpec("__constructor", []),
      fnSpec("deposit", [["from", "address"]]),
      fnSpec("withdraw", [["from", "address"]]),
      fnSpec("claim", [["from", "address"]]),
    ]);
    const hash = wasmHash(wasm);
    const dir = folder({
      "contract.wasm": wasm,
      "label.json": document({ deposit: { intent: "Deposit", fields: [{ path: ["from"], label: "Account" }] } }, hash),
    });

    const textRun = await readback("check", join(dir, "label.json"), "--wasm", join(dir, "contract.wasm"));
    expect(textRun.code).toBe(0);
    expect(textRun.stdout).toContain("1 of 3 functions have labels");
    expect(textRun.stdout).toContain("claim, withdraw");
    expect(textRun.stdout).not.toContain("__constructor");

    const jsonRun = await readback("check", join(dir, "label.json"), "--wasm", join(dir, "contract.wasm"), "--json");
    expect(jsonRun.code).toBe(0);
    const parsed = JSON.parse(jsonRun.stdout) as { files: { coverage: { labelled: number; total: number; unlabelled: string[] } }[] };
    expect(parsed.files[0]?.coverage).toEqual({ labelled: 1, total: 3, unlabelled: ["claim", "withdraw"] });

    const offlineRun = await readback("check", join(dir, "label.json"), "--offline");
    expect(offlineRun.code).toBe(0);
    expect(offlineRun.stdout).toMatch(/not known without a contract interface/i);
  });

  it("#17: show --json includes labels with status (draft or null) and --hash adds ledger/successful", async () => {
    const wasm = wasmWithSpec([fnSpec("go", [["from", "address"], ["amount", "i128"]])]);
    const { ledger, url } = await serve();
    const hash = ledger.code(wasm);
    ledger.instance(APP, { wasm: hash }, 100);
    const tx = envelope([invokeOp({ contract: APP, fn: "go", args: [addr(ALICE), i128(5)] })], ALICE);

    const noReviewDir = folder({
      "d.json": document({ go: { intent: "Go", fields: [{ path: ["from"], label: "From" }] } }, hash),
    });
    const noReviewRun = await readback("show", tx, "--rpc-url", url, "--descriptors", noReviewDir, "--json");
    expect(noReviewRun.code).toBe(0);
    const noReviewJson = JSON.parse(noReviewRun.stdout) as { labels: Record<string, { status: string | null }> };
    expect(noReviewJson.labels[hash]?.status).toBeNull();

    const reviewDir = folder({
      [`${hash}.json`]: JSON.stringify({
        wasm_hash: hash,
        name: "Demo contract",
        contracts: [APP],
        status: "draft",
        source: { url: "https://example.com/repo" },
      }),
    });
    const reviewRun = await readback("show", tx, "--rpc-url", url, "--descriptors", noReviewDir, "--reviews", reviewDir, "--json");
    expect(reviewRun.code).toBe(0);
    const reviewJson = JSON.parse(reviewRun.stdout) as { labels: Record<string, { name: string | null; status: string | null; source: string | null }> };
    expect(reviewJson.labels[hash]).toEqual({ name: "Demo contract", status: "draft", source: "https://example.com/repo" });
  });

  it("#21: --network-passphrase works with --rpc-url and rejects invalid combinations", async () => {
    const customPassphrase = "Standalone Network ; February 2017";
    const { ledger, url } = await serve();
    const originalReply = ledger.reply.bind(ledger);
    ledger.reply = (req) =>
      (req.method === "getNetwork"
        ? { jsonrpc: "2.0", id: req.id, result: { passphrase: customPassphrase, protocolVersion: 25 } }
        : originalReply(req));
    const wasm = wasmWithSpec([fnSpec("ping", [])]);
    const hash = ledger.code(wasm);
    ledger.instance(APP, { wasm: hash }, 100);
    const tx = envelope([invokeOp({ contract: APP, fn: "ping", args: [] })], ALICE);

    const ok = await readback("show", tx, "--rpc-url", url, "--network-passphrase", customPassphrase);
    expect(ok.code).toBe(0);

    const mismatch = await readback("show", tx, "--rpc-url", url, "--network-passphrase", "Wrong Passphrase");
    expect(mismatch.code).toBe(2);
    expect(mismatch.stderr).toMatch(/Wrong Passphrase/);

    const withoutUrl = await readback("show", tx, "--network-passphrase", customPassphrase);
    expect(withoutUrl.code).toBe(2);
    expect(withoutUrl.stderr).toMatch(/requires --rpc-url/i);

    const withNetwork = await readback("show", tx, "--network", "testnet", "--rpc-url", url, "--network-passphrase", customPassphrase);
    expect(withNetwork.code).toBe(2);
    expect(withNetwork.stderr).toMatch(/not both/i);
  });
});

// Sanity check: keep unused import lint clean by reading package.json version once.
const pkg = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8")) as { version: string };
expect(pkg.version).toBeTruthy();
