// PRD R21: readback check
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { StrKey } from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";
import { BAD_INPUT_NAME, descriptor, folder, GOOD, readback, tokenWasm } from "../helpers/cli.ts";

describe("exit codes", () => {
  it("0 for a correct file with the Wasm", async () => {
    const dir = folder({ "a.json": GOOD, "a.wasm": tokenWasm() });
    expect((await readback("check", join(dir, "a.json"), "--wasm", join(dir, "a.wasm"))).code).toBe(0);
  });

  it("1 for a field that the contract does not have, and the output names the function", async () => {
    const dir = folder({ "a.json": BAD_INPUT_NAME, "a.wasm": tokenWasm() });
    const run = await readback("check", join(dir, "a.json"), "--wasm", join(dir, "a.wasm"));
    expect(run.code).toBe(1);
    expect(run.all).toContain("transfer");
  });

  it.each<[string, string]>([
    ["text that is not JSON", "{"],
    ["a duplicate key", GOOD.replace('"version": 1', '"version": 1, "version": 1')],
    ["a bad hash", GOOD.replace(/[0-9a-f]{64}/, "ABC")],
    ["an unknown version", GOOD.replace('"version": 1', '"version": 9')],
    ["an empty intent", descriptor({ transfer: { intent: "" } })],
    ["an unknown key in a function", descriptor({ transfer: { intent: "Send", colour: "red" } })],
  ])("1 for %s, also with --offline", async (_name, text) => {
    expect((await readback("check", join(folder({ "a.json": text }), "a.json"), "--offline")).code).toBe(1);
  });

  it("1 if one of many files is bad, and the output names the bad file", async () => {
    const dir = folder({ "one.json": GOOD, "two.json": "{", "three.json": GOOD });
    const run = await readback("check", join(dir, "one.json"), join(dir, "two.json"), join(dir, "three.json"), "--offline");
    expect(run.code).toBe(1);
    expect(run.all).toContain("two.json");
  });

  it("checks the files in a folder and its subfolders", async () => {
    const dir = folder({ "one.json": GOOD });
    expect((await readback("check", dir, "--offline")).code).toBe(0);
    mkdirSync(join(dir, "deep"));
    writeFileSync(join(dir, "deep", "bad.json"), "{");
    expect((await readback("check", dir, "--offline")).code).toBe(1);
  });

  it("a Wasm that the file does not name is not a pass", async () => {
    const other = tokenWasm();
    const dir = folder({ "a.json": GOOD.replace(/[0-9a-f]{64}/, "ab".repeat(32)), "a.wasm": other });
    expect((await readback("check", join(dir, "a.json"), "--wasm", join(dir, "a.wasm"))).code).toBe(1);
  });
});

describe("--json", () => {
  it.each<[string, string, number]>([["good", GOOD, 0], ["bad", "{", 1]])("%s: only JSON on the standard output", async (_name, text, code) => {
    const run = await readback("check", folder({ "a.json": text }), "--offline", "--json");
    expect(run.code).toBe(code);
    expect(() => JSON.parse(run.stdout) as unknown).not.toThrow();
    expect(run.stdout).toContain("a.json");
  });
});

it("does not send control characters from a file to the terminal", async () => {
  const text = descriptor({ "\u001b[2Jevil": { intent: "\u001b[31mred", "\u202ekey": 1 } });
  const run = await readback("check", folder({ "a.json": text }), "--offline");
  expect(run.code).toBe(1);
  // eslint-disable-next-line no-control-regex
  expect(run.all).not.toMatch(/\u001b|\u202e/);
});

describe("--annotations (GitHub Actions PR annotations)", () => {
  it("prints no ::error annotation when a label file matches the built Wasm", async () => {
    const dir = folder({ "a.json": GOOD, "a.wasm": tokenWasm() });
    const run = await readback("check", join(dir, "a.json"), "--wasm", join(dir, "a.wasm"), "--annotations");
    expect(run.code).toBe(0);
    expect(run.all).not.toContain("::error");
  });

  it("prints a ::error annotation naming the file, function, and argument on mismatch", async () => {
    const dir = folder({ "a.json": BAD_INPUT_NAME, "a.wasm": tokenWasm() });
    const file = join(dir, "a.json");
    const run = await readback("check", file, "--wasm", join(dir, "a.wasm"), "--annotations");
    expect(run.code).toBe(1);
    expect(run.stdout).toContain(`::error file=${file},title=Readback label check::transfer`);
  });

  it("prints a ::error annotation naming a renamed function when checked against a built Wasm", async () => {
    const renamed = descriptor({
      send_renamed: { intent: "Send tokens", fields: [{ path: ["from"], label: "From" }] },
    });
    const dir = folder({ "a.json": renamed, "a.wasm": tokenWasm() });
    const file = join(dir, "a.json");
    const run = await readback("check", file, "--wasm", join(dir, "a.wasm"), "--annotations");
    expect(run.code).toBe(1);
    expect(run.stdout).toContain(`::error file=${file},title=Readback label check::send_renamed`);
  });

  it("names the renamed argument when the new Wasm has a hash that the file does not list yet", async () => {
    const old = JSON.stringify({ ...JSON.parse(BAD_INPUT_NAME) as object, wasm_hashes: ["0".repeat(64)] });
    const dir = folder({ "a.json": old, "a.wasm": tokenWasm() });
    const run = await readback("check", join(dir, "a.json"), "--wasm", join(dir, "a.wasm"), "--annotations");
    expect(run.code).toBe(1);
    expect(run.stdout).toMatch(/::error .*::transfer > .*recipient/);
    expect(run.stdout).toContain("wasm_hashes: The file does not list the given Wasm");
  });

  it("gives only the hash problem when the labels still fit the new Wasm", async () => {
    const old = JSON.stringify({ ...JSON.parse(GOOD) as object, wasm_hashes: ["0".repeat(64)] });
    const dir = folder({ "a.json": old, "a.wasm": tokenWasm() });
    const run = await readback("check", join(dir, "a.json"), "--wasm", join(dir, "a.wasm"), "--annotations");
    expect(run.code).toBe(1);
    expect(run.stdout.match(/::error/g)).toHaveLength(1);
    expect(run.stdout).toContain("add this hash to wasm_hashes");
  });

  it("never echoes a secret key inside a ::error annotation", async () => {
    const key = StrKey.encodeEd25519SecretSeed(Buffer.alloc(32, 7));
    const dir = folder({ [`${key}.json`]: GOOD });
    const run = await readback("check", dir, "--offline", "--annotations");
    expect(run.code).toBe(1);
    expect(run.stdout).toContain("::error title=Readback label check::");
    expect(run.all).not.toContain(key);
  });
});
