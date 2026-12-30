// Scaffold for CLI-3 and CLI-4. No test is written yet.
// Task: https://github.com/stellar-readback/readback-cli/blob/main/ROADMAP.md#m1-correct-and-honest-results

import { describe, it } from "vitest";

describe("a secret key", () => {
  it.todo("is in no output with no command");
  it.todo("is in no output with each command");
  it.todo("is in no output as an unknown option");
  it.todo("is in no output as the value of an option");
});

describe("recovery words", () => {
  it.todo("12 words from a public test vector give a warning");
  it.todo("24 words from a public test vector give a warning");
  it.todo("words with numbers in front give a warning");
  it.todo("words in separate arguments give a warning");
  it.todo("a correct transaction gives no warning");
  it.todo("the warning does not repeat the words");
  it.todo("the warning says to clear the history of the terminal");
  it.todo("no file is read and no request is sent");
});
