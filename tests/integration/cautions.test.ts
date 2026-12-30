// Scaffold for CLI-7, CLI-9 and CLI-19. No test is written yet.
// Task: https://github.com/stellar-readback/readback-cli/blob/main/ROADMAP.md#m1-correct-and-honest-results

import { describe, it } from "vitest";

describe("counts", () => {
  it.todo("a hidden struct member is counted");
  it.todo("a list that is shorter than the labels does not count a list position as a value");
});

describe("the account that pays", () => {
  it.todo("the same account gives no caution");
  it.todo("a different account gives a caution with both addresses");
  it.todo("a rule with no auth does not say who pays");
});

describe("extreme values", () => {
  it.todo("a minimum of 0");
  it.todo("the largest allowance");
  it.todo("a time in the past");
  it.todo("an end ledger in the past");
});
