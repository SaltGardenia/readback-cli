// CLI-17 (phrase pack validation) and scaffold for CLI-16 (default pack)
import { join } from "node:path";
import { en } from "stellar-readback";
import { describe, expect, it } from "vitest";
import { folder, NO_SERVER, paymentXdr, readback } from "../helpers/cli.ts";

function basePack(): Record<string, unknown> {
  return {
    locale: "en",
    name: "English",
    reviewed: false,
    intents: structuredClone(en.intents),
    labels: structuredClone(en.labels),
    reasons: structuredClone(en.reasons),
  };
}

async function runWithPack(pack: Record<string, unknown>) {
  const dir = folder({ "pack.json": JSON.stringify(pack) });
  return readback("show", paymentXdr(), "--locale", join(dir, "pack.json"), "--rpc-url", NO_SERVER);
}

describe("a phrase pack", () => {
  it("a valid pack succeeds", async () => {
    const run = await runWithPack(basePack());
    expect(run.code).toBe(0);
    expect(run.stdout).not.toBe("");
  });

  it("a pack with no title gives exit code 2, one clear message and no other output", async () => {
    const pack = basePack();
    pack["intents"] = { "Send tokens": { sentence: "Send {Amount} to {Recipient}" } };
    const run = await runWithPack(pack);
    expect(run.code).toBe(2);
    expect(run.stdout).toBe("");
    expect(run.stderr.trim()).not.toBe("");
    expect(run.stderr).not.toMatch(/Unexpected error/i);
    expect(run.stderr.trim().split("\n")).toHaveLength(1);
  });

  it("a label that is not text is refused", async () => {
    const pack = basePack();
    pack["labels"] = { Amount: 42 };
    const run = await runWithPack(pack);
    expect(run.code).toBe(2);
    expect(run.stdout).toBe("");
    expect(run.stderr.trim()).not.toBe("");
    expect(run.stderr).not.toMatch(/Unexpected error/i);
  });

  it("a missing reason is refused", async () => {
    const pack = basePack();
    const reasons = { ...(en.reasons as Record<string, unknown>) };
    Reflect.deleteProperty(reasons, "no_descriptor");
    pack["reasons"] = reasons;
    const run = await runWithPack(pack);
    expect(run.code).toBe(2);
    expect(run.stdout).toBe("");
    expect(run.stderr.trim()).not.toBe("");
    expect(run.stderr).not.toMatch(/Unexpected error/i);
  });

  it("a sentence that is not text is refused", async () => {
    const pack = basePack();
    pack["intents"] = { "Send tokens": { title: "Send tokens", sentence: 123 } };
    const run = await runWithPack(pack);
    expect(run.code).toBe(2);
    expect(run.stdout).toBe("");
    expect(run.stderr.trim()).not.toBe("");
    expect(run.stderr).not.toMatch(/Unexpected error/i);
  });
});

describe("the default pack", () => {
  it.todo("a lending pool call with no --locale has the title from the full English pack");
});
