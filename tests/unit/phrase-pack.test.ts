// Scaffold for CLI-16 and CLI-17. No test is written yet.
// Task: https://github.com/stellar-readback/readback-cli/blob/main/ROADMAP.md#m3-reviews-quality-and-browsers

import { describe, it } from "vitest";

describe("a phrase pack", () => {
  it.todo("a pack with no title gives exit code 2, one clear message and no other output");
  it.todo("a label that is not text is refused");
  it.todo("a missing reason is refused");
});

describe("the default pack", () => {
  it.todo("a lending pool call with no --locale has the title from the full English pack");
});
