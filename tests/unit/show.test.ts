// SPEC section 5: readback show, for transactions that need no network
import { Keypair } from "@stellar/stellar-sdk";
import { expect, it } from "vitest";
import { NO_SERVER, paymentXdr, readback } from "../helpers/cli.ts";

it("a payment has no description, and the output says so", async () => {
  const run = await readback("show", paymentXdr(), "--rpc-url", NO_SERVER);
  expect(run.code).toBe(0);
  expect(run.stdout).toMatch(/payment/i);
  expect(run.stdout).not.toMatch(/\bsafe\b|\btrusted\b|verified contract/i);
});

it("--json prints the view", async () => {
  const run = await readback("show", paymentXdr(), "--json", "--rpc-url", NO_SERVER);
  expect(run.code).toBe(0);
  expect(JSON.parse(run.stdout)).toMatchObject({ operations: [{ index: 0, auth: [] }] });
});

it("does not repeat a secret key", async () => {
  const secret = Keypair.random().secret();
  const run = await readback("show", secret, "--rpc-url", NO_SERVER);
  expect(run.code).toBe(2);
  expect(run.all).not.toContain(secret);
});
