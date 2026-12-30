// A secret in any argument is in no output. The recovery words are CLI-4 in ROADMAP.md.
import { join } from "node:path";
import { Keypair, StrKey } from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";
import { pastedTexts } from "../../../readback-core/tests/helpers/public-cases.ts";
import { callXdr, folder, GOOD, NO_SERVER, paymentXdr, readback, type Run } from "../helpers/cli.ts";
import { hasSecretKey } from "../../src/secrets.ts";

const secret = Keypair.random().secret();
const groups = secret.match(/.{4}/g) ?? [];
const hex = Buffer.from(Keypair.random().rawSecretKey()).toString("hex");
// The public test phrase of BIP-39 (entropy 7f7f…)
const WORDS = "legal winner thank year wave sausage worth useful legal winner thank yellow";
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

// Scaffold for CLI-4
describe("recovery words", () => {
  it.todo("12 words from a public test vector give a warning");
  it.todo("24 words from a public test vector give a warning");
  it.todo("words with numbers in front give a warning");
  it.todo("words in separate arguments give a warning");
  it.todo("a correct transaction gives no warning");
  it.todo("the warning does not repeat the words");
  it.todo("the warning says to clear the history of the terminal");
  it.todo("no file is read and no request is sent");
});
