// CLI-15: all fixed text of `readback show` in English, Spanish and French
import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { en } from "stellar-readback";
import { describe, expect, it } from "vitest";
import {
  addr, ALICE, authEntry, BOB, credentials, document, envelope, fnSpec, i128, invocationJson, invokeOp, type Json, TOKEN,
} from "../../../readback-core/tests/helpers/build.ts";
import { wasmWithSpec } from "../../../readback-core/tests/helpers/fake-ledger.ts";
import { MESSAGES } from "../../src/messages.ts";
import { folder, NO_SERVER, readback } from "../helpers/cli.ts";
import { serve } from "../helpers/server.ts";

function collectKeys(value: unknown, prefix = ""): string[] {
  if (value === null || typeof value !== "object") return [];
  const keys: string[] = [];
  for (const key of Object.keys(value).sort()) {
    const path = prefix ? `${prefix}.${key}` : key;
    const child = (value as Record<string, unknown>)[key];
    if (child !== null && typeof child === "object") {
      keys.push(...collectKeys(child, path));
    } else {
      keys.push(path);
    }
  }
  return keys;
}

function collectStrings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (typeof value === "function") {
    const fn = value as (...args: unknown[]) => unknown;
    const samples = [fn("X", "Y", "Z"), fn(1, true, null), fn(2, false, "Z")];
    return samples.filter((out): out is string => typeof out === "string");
  }
  if (value !== null && typeof value === "object") {
    return Object.values(value).flatMap(collectStrings);
  }
  return [];
}

const LABELS_PHRASES = fileURLToPath(new URL("../../../readback-labels/phrases", import.meta.url));
const HAS_LABELS = existsSync(join(LABELS_PHRASES, "es.json")) && existsSync(join(LABELS_PHRASES, "fr.json"));

async function setUpCall() {
  const wasm = wasmWithSpec([fnSpec("transfer", [["from", "address"], ["to", "address"], ["amount", "i128"]])]);
  const { ledger, url } = await serve();
  const hash = ledger.code(wasm);
  ledger.instance(TOKEN, { wasm: hash }, 100);
  ledger.results["decimals"] = { u32: 7 };
  ledger.results["symbol"] = { string: "POOL" };
  const descriptors = folder({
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
    }, hash),
  });
  const call = { contract: TOKEN, fn: "transfer", args: [addr(ALICE), addr(BOB), i128(10_000_000)] as Json[] };
  const sellOffer: Json = {
    source_account: null,
    body: {
      manage_sell_offer: {
        selling: "native",
        buying: { credit_alphanum4: { asset_code: "USDC", issuer: BOB } },
        amount: "10000000",
        price: { n: 1, d: 2 },
        offer_id: "0",
      },
    },
  };
  const tx = envelope([invokeOp(call, [authEntry(credentials.v2(ALICE, 4242), invocationJson(call))]), sellOffer], ALICE);
  return { url, descriptors, tx };
}

describe("the text of show (CLI-15)", () => {
  it("en, es and fr message tables have the exact same keys and no forbidden words", () => {
    const enKeys = collectKeys(MESSAGES.en);
    expect(enKeys.length).toBeGreaterThan(0);
    expect(collectKeys(MESSAGES.es)).toEqual(enKeys);
    expect(collectKeys(MESSAGES.fr)).toEqual(enKeys);

    const forbidden = /\b(?:safe|trusted|verified contract)\b/i;
    for (const locale of ["en", "es", "fr"] as const) {
      for (const text of collectStrings(MESSAGES[locale])) {
        expect(text, `${locale} message contains forbidden word: ${text}`).not.toMatch(forbidden);
      }
    }
  });

  it.skipIf(!HAS_LABELS)("the Spanish and French packs give no fixed English text of the CLI", async () => {
    const { url, descriptors, tx } = await setUpCall();
    const enRun = await readback("show", tx, "--rpc-url", url, "--descriptors", descriptors, "--locale", join(LABELS_PHRASES, "en.json"));
    expect(enRun.code).toBe(0);

    const englishUiPatterns = [
      /^From G/m,
      /\bOperation 1:/,
      /\bContract\s+C/,
      /\bFunction\s+transfer/,
      /\bRaw call\b/,
      /\bPermission from\b/,
      /\bExpires at ledger\b/,
      /Labels are statements by their authors/,
      /Readback does not explain it/,
    ];
    for (const pattern of englishUiPatterns) expect(enRun.stdout).toMatch(pattern);

    for (const locale of ["es", "fr"] as const) {
      const run = await readback("show", tx, "--rpc-url", url, "--descriptors", descriptors, "--locale", join(LABELS_PHRASES, `${locale}.json`));
      expect(run.code).toBe(0);
      expect(run.stdout).not.toBe(enRun.stdout);
      // Preserves technical identifiers (contract ID, function name, addresses)
      expect(run.stdout).toContain(TOKEN);
      expect(run.stdout).toContain("transfer");
      expect(run.stdout).toContain(ALICE);
      expect(run.stdout).toContain(BOB);
      // No fixed English CLI headings/labels remain
      for (const pattern of englishUiPatterns) expect(run.stdout, `${locale} leaked ${pattern}`).not.toMatch(pattern);
    }
  });

  it("a pack in a different language falls back to English fixed text", async () => {
    const dePack = folder({
      "de.json": JSON.stringify({ ...en, locale: "de", name: "Deutsch" }),
    });
    const op: Json = { source_account: null, body: { payment: { destination: BOB, asset: "native", amount: "10000000" } } };
    const run = await readback("show", envelope([op], ALICE), "--rpc-url", NO_SERVER, "--locale", join(dePack, "de.json"));
    expect(run.code).toBe(0);
    expect(run.stdout).toContain("Operation 1:");
    expect(run.stdout).toContain("Labels are statements by their authors");
  });

  it.skipIf(!HAS_LABELS)("--json gives the same output with each pack", async () => {
    const { url, descriptors, tx } = await setUpCall();
    const enJson = await readback("show", tx, "--rpc-url", url, "--descriptors", descriptors, "--locale", join(LABELS_PHRASES, "en.json"), "--json");
    const esJson = await readback("show", tx, "--rpc-url", url, "--descriptors", descriptors, "--locale", join(LABELS_PHRASES, "es.json"), "--json");
    const frJson = await readback("show", tx, "--rpc-url", url, "--descriptors", descriptors, "--locale", join(LABELS_PHRASES, "fr.json"), "--json");
    expect(enJson.code).toBe(0);
    expect(esJson.stdout).toBe(enJson.stdout);
    expect(frJson.stdout).toBe(enJson.stdout);
  });
});
