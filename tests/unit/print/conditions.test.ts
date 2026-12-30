// Scaffold for CLI-12. No test is written yet.
// Task: https://github.com/stellar-readback/readback-cli/blob/main/ROADMAP.md#m2-complete-reading

import { describe, it } from "vitest";

describe("the conditions", () => {
  it.todo("each type of memo");
  it.todo("a transaction with no memo says so");
  it.todo("a fee-bump transaction shows the outer fee and who pays it");
  it.todo("a transaction with no time limit says so");
  it.todo("a memo with control characters cannot change the terminal");
});
