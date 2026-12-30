// A secret in any argument or file is in no output.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { Keypair, StrKey } from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";
import { pastedTexts } from "../../../readback-core/tests/helpers/public-cases.ts";
import { BAD_INPUT_NAME, callXdr, descriptor, folder, GOOD, NO_SERVER, paymentXdr, readback, type Run, sha256, tokenWasm } from "../helpers/cli.ts";
import { serve } from "../helpers/server.ts";
import { secretCases } from "../../../readback-core/tests/helpers/secret-cases.ts";
import { hasRecoveryWords, hasSecretKey } from "../../src/secrets.ts";

const secret = Keypair.random().secret();
const groups = secret.match(/.{4}/g) ?? [];
const hex = Buffer.from(Keypair.random().rawSecretKey()).toString("hex");
// Public test phrases of BIP-39 (12 words: entropy 7f7f…; 24 words: all-zero entropy)
const WORDS = "legal winner thank year wave sausage worth useful legal winner thank yellow";
const WORDS_24 = `${"abandon ".repeat(23)}art`;
const CONTRACT = "CAS3J7GYLGXMF6TDJBBYYSE3HQ6BBSMLNUQ34T6TZMYMW2EVH34XOWMA";

/** A command that stops. No part of the text that is long enough to help a thief is in its output. */
function expectNoTrace(run: Run, text: string): void {
  expect(run.code).toBe(2);
  expect(run.stderr.trim()).not.toBe("");
  const output = run.all.toLowerCase().replace(/\s/g, "");
  const hidden = text.toLowerCase().replace(/\s/g, "");
  for (let start = 0; start + 12 <= hidden.length; start += 4) expect(output).not.toContain(hidden.slice(start, start + 12));
}

describe.concurrent("a secret key", () => {
  it.each<[string, string[]]>([
    ["with no command", [secret]],
    ["with no command, before a command", [secret, "show"]],
    ["with help", ["show", secret, "--help"]],
    ["after an unknown command", ["explain", secret]],
    ["inside an unknown command", [`show${secret}`]],
    ["after show", ["show", secret]],
    ["after show, as JSON", ["show", secret, "--json"]],
    ["after show, with --hash", ["show", secret, "--hash"]],
    ["as the second argument of show", ["show", callXdr(), secret]],
    ["after check", ["check", secret, "--offline"]],
    ["after check, as JSON", ["check", secret, "--offline", "--json"]],
    ["after init", ["init", secret]],
    ["as an unknown option", ["show", `--${secret}`]],
    ["as the value of an unknown option", ["check", ".", `--key=${secret}`]],
    ["as the value of --network", ["show", callXdr(), "--network", secret]],
    ["as the value of --rpc-url", ["show", callXdr(), "--rpc-url", secret]],
    ["inside the address in --rpc-url", ["show", callXdr(), "--rpc-url", `http://127.0.0.1:1/${secret}`]],
    ["as the value of --locale", ["show", callXdr(), "--locale", secret]],
    ["as the value of --descriptors", ["show", callXdr(), "--descriptors", secret]],
    ["as the value of --contract", ["init", "--contract", secret]],
    ["as the value of --wasm", ["init", "--wasm", secret]],
    ["as the value of --out", ["init", "--contract", CONTRACT, "--out", secret]],
    ["after = in an option", ["show", callXdr(), `--network=${secret}`]],
    ["after = in an option with no value", ["show", callXdr(), `--json=${secret}`]],
    ["in a path", ["check", `/nothing/${secret}/a.json`]],
    ["with space around it", ["check", `  ${secret}\n`]],
    ["in lower case", ["check", secret.toLowerCase()]],
    ["in groups of 4, in one argument", ["check", groups.join(" ")]],
    ["in groups of 4, in more than one argument", ["check", ...groups]],
    ["inside a longer text", ["check", `my key is ${secret} please help`]],
    ["divided by /", ["check", `${secret.slice(0, 28)}/${secret.slice(28)}`]],
    ["divided by +", ["check", `${secret.slice(0, 28)}+${secret.slice(28)}`]],
    ["with one wrong character", ["check", `${secret.slice(0, 30)}${secret[30] === "A" ? "B" : "A"}${secret.slice(31)}`]],
    ["with one wrong character, after =", ["show", callXdr(), `--network=${secret.slice(0, 30)}${secret[30] === "A" ? "B" : "A"}${secret.slice(31)}`]],
  ])("%s", async (_name, args) => {
    const run = await readback(...args);
    expectNoTrace(run, secret);
    expect(run.stdout).toBe("");
    expect(run.stderr).toMatch(/secret key/);
    expect(run.stderr).toMatch(/history of this terminal/);
  });
});

// CLI-25: readback-web tests its copy of the rules with the same list.
it.each(secretCases())("the same answer as the web page: $name", ({ text, secret: expected }) => {
  expect(hasSecretKey([text]) || hasRecoveryWords([text])).toBe(expected);
});

it("stops the command before it writes a file", async () => {
  const dir = folder();
  const run = await readback("init", "--contract", CONTRACT, "--out", join(dir, secret));
  expectNoTrace(run, secret);
  expect(run.stderr).toMatch(/secret key/);
});

describe("text that is not a secret key", () => {
  it("a contract ID, a public key, a hash and a file name", () => {
    for (let i = 0; i < 200; i++) {
      const bytes = Buffer.from(Keypair.random().rawPublicKey());
      expect(hasSecretKey(["init", "--contract", StrKey.encodeContract(bytes), "--out", "draft.json"])).toBe(false);
      expect(hasSecretKey(["show", StrKey.encodeEd25519PublicKey(bytes)])).toBe(false);
      expect(hasSecretKey(["show", bytes.toString("hex"), "--hash"])).toBe(false);
      expect(hasSecretKey(["check", `descriptors/${bytes.toString("hex")}.json`])).toBe(false);
    }
  });
  it("real transactions", () => {
    const texts = pastedTexts();
    expect(texts.length).toBeGreaterThan(0);
    for (const text of [...texts.map((item) => item.text), callXdr(), paymentXdr()]) expect(hasSecretKey(["show", text, "--rpc-url", NO_SERVER])).toBe(false);
  });
  it("a transaction with the letters of a key and a wrong checksum", () => {
    expect(hasSecretKey(["show", `AAAA${"S".repeat(60)}AAAA`])).toBe(false);
  });
});

// These are not found as a secret. Thus no message can repeat an argument that is not a clear path.
describe.concurrent.each<[string, string]>([
  ["a private key of 64 hex characters", hex],
  ["the same with 0x", `0x${hex}`],
  ["recovery words", WORDS],
  ["recovery words with numbers", WORDS.split(" ").map((word, index) => `${index + 1}. ${word}`).join(" ")],
  ["a transaction", callXdr()],
])("an incorrect argument is not repeated: %s", (_name, text) => {
  it.each<[string, string[]]>([
    ["no command", [text]],
    ["check", ["check", text, "--offline"]],
    ["check, in a folder", ["check", `./${text}`, "--offline"]],
    ["init", ["init", text]],
    ["an unknown option", ["show", `--${text}`]],
    ["--network", ["show", callXdr(), "--network", text]],
    ["--rpc-url", ["show", callXdr(), "--rpc-url", text]],
    ["--locale", ["show", callXdr(), "--locale", text]],
    ["--descriptors", ["show", callXdr(), "--descriptors", text]],
    ["--contract", ["init", "--contract", text]],
    ["--wasm", ["init", "--wasm", text]],
    ["--wasm of check", ["check", ".", "--wasm", text]],
    ["an option that has no value", ["show", callXdr(), `--json=${text}`]],
  ])("%s", async (_place, args) => {
    expectNoTrace(await readback(...args), text);
  });
});

// One missing character can be found again with the checksum.
describe.concurrent.each<[string, string]>([
  ["without its last character", `./${secret.slice(0, -1)}`],
  ["without its first character, as a file name", `${secret.slice(1)}.json`],
  ["cut off, with a full stop", `${secret.slice(0, 54)}.`],
])("a damaged key in a path is not repeated: %s", (_name, text) => {
  it.each<[string, string[]]>([
    ["check", ["check", text, "--offline"]],
    ["--locale", ["show", callXdr(), "--locale", text]],
    ["--descriptors", ["show", callXdr(), "--descriptors", text]],
    ["--wasm", ["init", "--wasm", text]],
  ])("%s", async (_place, args) => {
    expectNoTrace(await readback(...args), text);
  });
});

it("recovery words in separate arguments are not repeated", async () => {
  const run = await readback("check", ...WORDS.split(" "));
  expect(run.code).toBe(2);
  for (const word of WORDS.split(" ")) expect(run.all).not.toContain(word);
});

describe("a message still helps", () => {
  it.each<[string, string[], RegExp]>([
    ["a path that does not exist", ["check", "labels/missing.json"], /Cannot find labels\/missing\.json/],
    ["a missing label file with the normal name", ["check", `descriptors/${hex}.json`], new RegExp(`Cannot find descriptors/${hex}\\.json`)],
    ["a missing Wasm file with its hash as the name", ["init", "--wasm", `${hex}.wasm`], new RegExp(`Cannot read the file: ${hex}\\.wasm`)],
    ["a missing folder with a simple name", ["check", ".", "descriptors"], /Cannot find descriptors/],
    ["the place of a text that can be a secret", ["check", ".", hex], /Cannot find path 2 \(not shown, because it can be a secret\)/],
    ["a wrong network", ["show", callXdr(), "--network", "mars"], /--network must be public or testnet/],
    ["an unknown option", ["check", ".", "--fast"], /--wasm, --offline, --json/],
    ["an option with no value", ["show", callXdr(), "--rpc-url"], /--rpc-url has a missing or incorrect value/],
    ["a value with no option", ["init", "abc"], /--contract, --wasm, --out/],
  ])("%s", async (_name, args, message) => {
    const run = await readback(...args);
    expect(run.code).toBe(2);
    expect(run.stderr).toMatch(message);
  });

  it("a report has the name of each file", async () => {
    const dir = folder({ [`${hex}.json`]: GOOD });
    const run = await readback("check", dir, "--offline", "--json");
    expect(run.code).toBe(0);
    expect(run.stdout).toContain(`${hex}.json`);
  });
});

// CLI-4: recovery words and secret-like paths
describe("recovery words", () => {
  function expectWordsWarning(run: Run, words: string): void {
    expect(run.code).toBe(2);
    expect(run.stdout).toBe("");
    expect(run.stderr).toMatch(/recovery words/i);
    expect(run.stderr).toMatch(/history of this terminal/i);
    for (const word of words.split(/\s+/)) expect(run.all.toLowerCase()).not.toContain(word.toLowerCase());
  }

  it("12 words from a public test vector give a warning", async () => {
    for (const args of [[WORDS], ["show", WORDS], ["check", WORDS, "--offline"]]) {
      expectWordsWarning(await readback(...args), WORDS);
    }
  });

  it("24 words from a public test vector give a warning", async () => {
    expectWordsWarning(await readback("show", WORDS_24), WORDS_24);
  });

  it("words with numbers in front give a warning", async () => {
    const numbered = WORDS.split(" ").map((word, index) => `${index + 1}. ${word}`).join(" ");
    expectWordsWarning(await readback("show", numbered), WORDS);
  });

  it("words in separate arguments give a warning", async () => {
    expectWordsWarning(await readback("show", ...WORDS.split(" ")), WORDS);
    expectWordsWarning(await readback("check", ...WORDS.split(" ")), WORDS);
  });

  it("recovery words formatted as a path give a warning and are not repeated", async () => {
    const asPath = `./${WORDS.replaceAll(" ", "-")}`;
    expectWordsWarning(await readback("check", asPath, "--offline"), WORDS);
  });

  it("a hex key with signs formatted as a path is not repeated", async () => {
    const dashed = `./${hex.replace(/(.{8})/g, "$1-").slice(0, -1)}`;
    const run = await readback("check", dashed, "--offline");
    expect(run.code).toBe(2);
    expect(run.stdout).toBe("");
    const output = run.all.toLowerCase().replace(/[^a-z0-9]/g, "");
    for (let start = 0; start + 12 <= hex.length; start += 4) expect(output).not.toContain(hex.slice(start, start + 12));
  });

  it("a correct transaction gives no warning", async () => {
    const run = await readback("show", paymentXdr(), "--rpc-url", NO_SERVER);
    expect(run.code).toBe(0);
    expect(run.stderr).not.toMatch(/recovery words/i);
  });

  it("no file is written and no request is sent", async () => {
    const dir = folder();
    const out = join(dir, "out.json");
    const initRun = await readback("init", "--contract", WORDS, "--out", out);
    expectWordsWarning(initRun, WORDS);
    expect(existsSync(out)).toBe(false);

    const { ledger, url } = await serve();
    const showRun = await readback("show", WORDS, "--rpc-url", url);
    expectWordsWarning(showRun, WORDS);
    expect(ledger.requests).toEqual([]);
  });
});

// CLI-26: a secret key inside a file that `check` reads is never printed, while keeping exit code 1 and the FileReport JSON shape
describe("a secret key inside a file", () => {
  function expectRedactedCheckFailure(run: Run, asJson: boolean): void {
    expect(run.code).toBe(1);
    const output = run.all.toLowerCase().replace(/\s/g, "");
    const hidden = secret.toLowerCase();
    for (let start = 0; start + 12 <= hidden.length; start += 4) expect(output).not.toContain(hidden.slice(start, start + 12));
    if (asJson) {
      const report = JSON.parse(run.stdout) as {
        ok: boolean;
        files: { file: string; ok: boolean; checkedAgainst: string[]; notChecked: string[]; problems: { code: string; message: string; path: (string | number)[]; function: string | null }[] }[];
      };
      expect(report.ok).toBe(false);
      expect(report.files.length).toBeGreaterThan(0);
      for (const file of report.files) {
        expect(typeof file.file).toBe("string");
        expect(file.ok).toBe(false);
        expect(Array.isArray(file.checkedAgainst)).toBe(true);
        expect(Array.isArray(file.notChecked)).toBe(true);
        expect(Array.isArray(file.problems)).toBe(true);
        expect(file.problems.length).toBeGreaterThan(0);
      }
    }
  }

  it.each([false, true])("as a function name (json=%s)", async (asJson) => {
    const dir = folder({
      "a.json": descriptor({ [secret]: { intent: "Send tokens", fields: [{ path: ["to"], label: "Recipient" }] } }),
      "a.wasm": tokenWasm(),
    });
    const run = await readback("check", join(dir, "a.json"), "--wasm", join(dir, "a.wasm"), ...(asJson ? ["--json"] : []));
    expectRedactedCheckFailure(run, asJson);
  });

  it.each([false, true])("as an unknown JSON key (json=%s)", async (asJson) => {
    const dir = folder({
      "a.json": descriptor({ transfer: { intent: "Send tokens", [secret]: "x", fields: [{ path: ["to"], label: "Recipient" }] } }),
    });
    const run = await readback("check", join(dir, "a.json"), "--offline", ...(asJson ? ["--json"] : []));
    expectRedactedCheckFailure(run, asJson);
  });

  it.each([false, true])("as a string value in a field (json=%s)", async (asJson) => {
    const dir = folder({
      "a.json": JSON.stringify({
        version: 1,
        wasm_hashes: [sha256(tokenWasm())],
        functions: { transfer: { intent: "Send tokens", fields: [{ path: [secret], label: secret, format: secret }] } },
      }),
      "a.wasm": tokenWasm(),
    });
    const run = await readback("check", join(dir, "a.json"), "--wasm", join(dir, "a.wasm"), ...(asJson ? ["--json"] : []));
    expectRedactedCheckFailure(run, asJson);
  });

  it.each([false, true])("as a string value in an otherwise valid label file (json=%s)", async (asJson) => {
    const dir = folder({
      "a.json": descriptor({ transfer: { intent: secret, fields: [{ path: ["to"], label: "Recipient" }] } }),
    });
    const run = await readback("check", join(dir, "a.json"), "--offline", ...(asJson ? ["--json"] : []));
    expectRedactedCheckFailure(run, asJson);
  });

  it.each([false, true])("as a file name inside a checked folder (json=%s)", async (asJson) => {
    const dir = folder({ [`${secret}.json`]: GOOD });
    const run = await readback("check", dir, "--offline", ...(asJson ? ["--json"] : []));
    expectRedactedCheckFailure(run, asJson);
  });

  it.each([false, true])("as a file name with a failing descriptor inside a checked folder (json=%s)", async (asJson) => {
    const dir = folder({ [`${secret}.json`]: BAD_INPUT_NAME, "a.wasm": tokenWasm() });
    const run = await readback("check", dir, "--wasm", join(dir, "a.wasm"), ...(asJson ? ["--json"] : []));
    expectRedactedCheckFailure(run, asJson);
  });
});
