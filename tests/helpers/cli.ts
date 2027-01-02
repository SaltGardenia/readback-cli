// Runs the built command, as a user does. Run `npm run build` in readback-core and readback-cli first.
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { xdr } from "@stellar/stellar-sdk";
import { onTestFinished } from "vitest";

export const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const { bin } = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")) as { bin: { readback: string } };
const MAIN = join(ROOT, bin.readback);

/** A local port with no server: a connection fails immediately and no request leaves the machine. */
export const NO_SERVER = "http://127.0.0.1:1";

export interface Run { code: number | null; stdout: string; stderr: string; all: string }

export const readback = (...args: string[]): Promise<Run> => run(args);
/** Runs the command in another folder, as a person does from wherever they are. */
export const readbackFrom = (cwd: string, ...args: string[]): Promise<Run> => run(args, undefined, cwd);
/** Gives the text to standard input, as a pipe does. */
export const readbackPipe = (input: string, ...args: string[]): Promise<Run> => run(args, input);

function run(args: string[], input?: string, cwd?: string): Promise<Run> {
  if (!existsSync(MAIN)) throw new Error(`the command is not built: ${MAIN}`);
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [MAIN, ...args], { cwd, env: { PATH: process.env["PATH"], NO_COLOR: "1" }, stdio: [input === undefined ? "ignore" : "pipe", "pipe", "pipe"], timeout: 25_000 });
    child.stdin?.on("error", () => { /* the command can stop before it reads everything */ });
    child.stdin?.end(input);
    let stdout = "";
    let stderr = "";
    child.stdout?.on("data", (data: Buffer) => { stdout += data.toString(); });
    child.stderr?.on("data", (data: Buffer) => { stderr += data.toString(); });
    child.on("error", reject);
    child.on("close", (code) => { resolve({ code, stdout, stderr, all: stdout + stderr }); });
  });
}

/** A new folder with the given files. The folder is removed after the test. */
export function folder(files: Record<string, string | Uint8Array> = {}): string {
  const path = mkdtempSync(join(tmpdir(), "readback-cli-"));
  onTestFinished(() => { rmSync(path, { recursive: true, force: true }); });
  for (const [name, content] of Object.entries(files)) writeFileSync(join(path, name), content);
  return path;
}

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

/** The smallest Wasm file with a contract interface: transfer(from, to, amount) and set_limit(limit). */
export function tokenWasm(): Uint8Array {
  const fn = (name: string, inputs: [string, Json][]): number[] => [...xdr.ScSpecEntry.fromJson({
    function_v0: { doc: "", name, inputs: inputs.map(([input, type]) => ({ doc: "", name: input, type })), outputs: [] },
  }).toXdr()];
  const payload = [...fn("transfer", [["from", "address"], ["to", "address"], ["amount", "i128"]]), ...fn("set_limit", [["limit", "u32"]])];
  const leb = (n: number): number[] => (n < 128 ? [n] : [(n & 127) | 128, ...leb(n >>> 7)]);
  const name = new TextEncoder().encode("contractspecv0");
  return new Uint8Array([0, 0x61, 0x73, 0x6d, 1, 0, 0, 0, 0, ...leb(1 + name.length + payload.length), name.length, ...name, ...payload]);
}

export const sha256 = (data: string | Uint8Array): string => createHash("sha256").update(data).digest("hex");

export const descriptor = (functions: Record<string, Json>): string =>
  JSON.stringify({ version: 1, wasm_hashes: [sha256(tokenWasm())], functions }, null, 2);

export const GOOD = descriptor({ transfer: { intent: "Send tokens", fields: [{ path: ["to"], label: "Recipient" }] } });
export const BAD_INPUT_NAME = descriptor({ transfer: { intent: "Send tokens", fields: [{ path: ["recipient"], label: "Recipient" }] } });

const account = (byte: string): string => (xdr.ScVal.scvAddress(xdr.ScAddress.scAddressTypeAccount(
  xdr.PublicKey.fromXdr(`00000000${byte.repeat(32)}`, "hex") as xdr.PublicKey,
)).toJson() as { address: string }).address;

const transaction = (body: Json): string => xdr.TransactionEnvelope.fromJson({
  tx: { tx: { source_account: account("01"), fee: 100, seq_num: "1", cond: "none", memo: "none", operations: [{ source_account: null, body }], ext: "v0" }, signatures: [] },
}).toXdr("base64");

export const RECIPIENT = account("02");
export const paymentXdr = (): string => transaction({ payment: { destination: RECIPIENT, asset: "native", amount: "10000000" } });
export const callXdr = (): string => transaction({ invoke_host_function: {
  host_function: { invoke_contract: { contract_address: "CAS3J7GYLGXMF6TDJBBYYSE3HQ6BBSMLNUQ34T6TZMYMW2EVH34XOWMA", function_name: "go", args: [] } }, auth: [],
} });
