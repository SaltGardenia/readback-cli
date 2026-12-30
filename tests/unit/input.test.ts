// Scaffold for CLI-18. No test is written yet.
// Task: https://github.com/stellar-readback/readback-cli/blob/main/ROADMAP.md#m3-reviews-quality-and-browsers

import { describe, it } from "vitest";

describe("standard input", () => {
  it.todo("a transaction from a pipe gives the same output as an argument");
  it.todo("`-` reads standard input");
  it.todo("a secret key from a pipe is refused and is in no output");
  it.todo("a hash from a pipe needs --hash");
  it.todo("no argument and no pipe is incorrect use");
});
