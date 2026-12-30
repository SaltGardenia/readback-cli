// CLI-18: `readback show` reads the transaction from standard input
import { Keypair } from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";
import { paymentXdr, readback, readbackPipe } from "../helpers/cli.ts";

describe.concurrent("standard input", () => {
  it("a transaction from a pipe gives the same output as an argument, also with `-`", async () => {
    const [argument, pipe, dash] = await Promise.all([
      readback("show", paymentXdr()), readbackPipe(`${paymentXdr()}\n`, "show"), readbackPipe(paymentXdr(), "show", "-"),
    ]);
    expect(argument.code).toBe(0);
    expect(argument.stdout).toContain("Send 1 XLM");
    expect(pipe).toEqual(argument);
    expect(dash).toEqual(argument);
  });
  it("an argument wins over a pipe", async () => {
    const run = await readbackPipe("not a transaction", "show", paymentXdr());
    expect(run.code).toBe(0);
  });
  it.each(["show", "show -"])("a secret key is refused and is in no output: %s", async (command) => {
    const secret = Keypair.random().secret();
    const run = await readbackPipe(`${secret}\n`, ...command.split(" "));
    expect(run.code).toBe(2);
    expect(run.stderr).toMatch(/secret key/);
    expect(run.all).not.toContain(secret.slice(0, 12));
  });
  it("recovery words are refused", async () => {
    const run = await readbackPipe("legal winner thank year wave sausage worth useful legal winner thank yellow", "show");
    expect(run.code).toBe(2);
    expect(run.stderr).toMatch(/recovery words/);
    expect(run.all).not.toContain("sausage");
  });
  it("a hash needs --hash", async () => {
    const run = await readbackPipe("0a".repeat(32), "show");
    expect(run.code).toBe(2);
    expect(run.stderr).toMatch(/--hash/);
  });
  it.each<[string, string[]]>([["no argument", ["show"]], ["`-`", ["show", "-"]]])("no text is incorrect use: %s", async (_name, args) => {
    for (const run of [await readback(...args), await readbackPipe(" \n", ...args)]) {
      expect(run.code).toBe(2);
      expect(run.stderr).toMatch(/Give one transaction/);
    }
  });
});
