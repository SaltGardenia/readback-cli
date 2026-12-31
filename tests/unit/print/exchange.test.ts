// Path payments and offers in `readback show`
import { describe, expect, it } from "vitest";
import type { ExplainedOperation } from "stellar-readback";
import { ALICE, BOB, envelope, type Json, USDC_ISSUER } from "../../../../readback-core/tests/helpers/build.ts";
import { MESSAGES } from "../../../src/messages.ts";
import { formatOperation } from "../../../src/print/operations.ts";
import { NO_SERVER, readback } from "../../helpers/cli.ts";

const USDC: Json = { credit_alphanum4: { asset_code: "USDC", issuer: USDC_ISSUER } };
const USDC_TEXT = `USDC:${USDC_ISSUER}`;
const show = async (body: Json): Promise<string> => {
  const run = await readback("show", envelope([{ source_account: null, body }], ALICE), "--rpc-url", NO_SERVER);
  expect(run.code).toBe(0);
  expect(run.stdout).not.toMatch(/Readback does not explain it/i);
  return run.stdout;
};
const sell = (change: Record<string, Json> = {}): Json => ({
  manage_sell_offer: { selling: "native", buying: USDC, amount: "1000000000", price: { n: 23, d: 200 }, offer_id: "0", ...change },
});
const strictReceive = (change: Record<string, Json> = {}): Json => ({
  path_payment_strict_receive: {
    send_asset: "native", send_max: "100000000", destination: BOB, dest_asset: USDC, dest_amount: "11500000", path: [], ...change,
  },
});

describe("path payments", () => {
  it("strict send says the exact payment and the minimum", async () => {
    const text = await show({
      path_payment_strict_send: { send_asset: "native", send_amount: "100000000", destination: BOB, dest_asset: USDC, dest_min: "11500000", path: [USDC] },
    });
    expect(text).toContain(`Send 10 XLM. ${BOB} gets at least 1.15 ${USDC_TEXT}`);
    expect(text).toContain(MESSAGES.en.exchange.path);
  });

  it("strict receive says the exact result and the maximum", async () => {
    expect(await show(strictReceive())).toContain(`Send 1.15 ${USDC_TEXT} to ${BOB} and pay up to 10 XLM`);
  });

  it("a path payment to the same account is an exchange", async () => {
    expect(await show(strictReceive({ destination: ALICE }))).toContain(`Exchange up to 10 XLM for 1.15 ${USDC_TEXT}`);
  });

  it("the largest possible maximum has a caution", async () => {
    expect(await show(strictReceive({ send_max: "9223372036854775807" }))).toContain(MESSAGES.en.exchange.noLimit);
    expect(await show(strictReceive())).not.toContain(MESSAGES.en.exchange.noLimit);
  });
});

describe("offers", () => {
  it("a sell offer has the amount and the price of one unit", async () => {
    const text = await show(sell());
    expect(text).toContain(`Offer to sell 100 XLM for ${USDC_TEXT}`);
    expect(text).toContain(`0.115 ${USDC_TEXT} for 1 XLM`);
  });

  it("a buy offer counts the amount in the asset that the account gets", async () => {
    const text = await show({
      manage_buy_offer: { selling: USDC, buying: "native", buy_amount: "1000000000", price: { n: 1, d: 3 }, offer_id: "5" },
    });
    expect(text).toContain(`Change offer 5: buy 100 XLM and pay with ${USDC_TEXT}`);
    expect(text).toContain(`about 0.3333333 ${USDC_TEXT} for 1 XLM`);
  });

  it("amount 0 removes the offer, and no price is shown", async () => {
    const text = await show(sell({ amount: "0", offer_id: "77" }));
    expect(text).toContain(`Remove offer 77 (XLM for ${USDC_TEXT})`);
    expect(text).not.toContain("0.115");
  });

  it("each language has its own text", () => {
    const { en, es, fr } = MESSAGES;
    for (const key of ["send", "sendMax", "receive", "receiveMin", "path", "priceLabel", "noLimit"] as const) {
      expect(new Set([en, es, fr].map((messages) => messages.exchange[key])).size, key).toBe(3);
    }
  });
});

it("a type that this version does not know gives null, so the raw contents are shown", () => {
  expect(formatOperation({ kind: "someNewOperation" } as unknown as ExplainedOperation, MESSAGES.en)).toBeNull();
});
