# Roadmap: readback-cli

This file has the remaining tasks of `readback-cli`. The [roadmap of readback-core](https://github.com/stellar-readback/readback-core/blob/main/ROADMAP.md) has the plan for the full product: the definition of "100% ready", the order between the repos and the map from each known problem to its task.

## How to update this file

A maintainer updates this file after a merge. A contribution does not change it, so pull requests do not conflict here. For each merge:

1. Tick the task when each point in "Done when" is true. If only a part is complete, do not tick it. Write below the task what remains.
2. Add a task for each new problem that you found. Use the next free number. Never use a number again, also after you remove a task.
3. Correct the count in "Status", and each "Depends on" that changed.
4. Add a line to the change log at the end.

If a task belongs to a different repo, add it to the roadmap of that repo.

"Agent" means that a coding agent can do the task. "Agent, after a person agrees" means that a person must first accept the solution, because it changes a public type, a rule, a warning or a similar thing. "Person" means that an agent must not do it.

## Status

Tasks of this repo: 21 done / 26 total. M0 is not in the count.

## M0: Done

- [x] The commands `init`, `check` and `show` work from the repo.
- [x] `action.yml` exists. It cannot work before the CLI is on npm.

## M1: Correct and honest results

A result must not hide a value, and an error must not look like a fact. This comes before new functions.

- [ ] **CLI-1: Reserve the npm name `stellar-readback-cli`**
  - What: Reserve the name on npm for the project. If that is not possible, choose a different name, and change it in `package.json`, `action.yml` and the README.
  - Why: `action.yml` gets this name from npm. The name must belong to the project before a document tells people to use `npx` or the Action. See [R36](https://github.com/stellar-readback/readback-core/blob/main/docs/PRD.md#4-requirements), [R22](https://github.com/stellar-readback/readback-core/blob/main/docs/PRD.md#4-requirements).
  - Owner: person. Size: small. Depends on: nothing.
  - Done when: The npm page of the name shows an account of the project as the owner.

- [x] **CLI-2: Remove the Action example from the README until the release**
  - What: Keep the sentence that the Action is not available yet. Remove the example that people can copy.
  - Why: The Action cannot work before the package is on npm. See [R22](https://github.com/stellar-readback/readback-core/blob/main/docs/PRD.md#4-requirements).
  - Owner: agent. Size: small. Depends on: nothing.
  - Done when: The README has no command or example that gets the CLI from npm.

- [x] **CLI-3: Never print a secret key in an error message**
  - What: Look for a secret key in all arguments before a command starts. Do not print the value of an argument that is not correct.
  - Why: `readback <key>`, `readback check <key>` and some wrong options printed the text. A CI log can keep it. See [B16](https://github.com/stellar-readback/readback-core/blob/main/docs/ARCHITECTURE.md#121-what-would-break), [S9](https://github.com/stellar-readback/readback-core/blob/main/docs/PRD.md#5-safety-requirements).
  - Owner: agent. Size: small. Depends on: nothing.
  - Done when: Tests with a made-up key cover no command, each command, an unknown option and a wrong value. The key is in no output.

- [x] **CLI-4: Warn when the input looks like recovery words**
  - What: Find 12 to 24 recovery words before the tool reads files or uses the network.
  - Why: Now the person gets no warning. See [S9](https://github.com/stellar-readback/readback-core/blob/main/docs/PRD.md#5-safety-requirements), [cli issue 2](https://github.com/stellar-readback/readback-cli/issues/2).
  - Owner: agent. Size: small. Depends on: CLI-3.
  - Done when: All points in "Done when" of the GitHub issue are complete.
  - Also: Recovery words or a hex key with signs between the parts look like a path, for example `./legal-winner-…`. A message can repeat them. Correct this here.

- [x] **CLI-5: Show the raw call after a network error**
  - What: Print the raw call from the text, and the network error beside it. Decide the exit code.
  - Why: One failed request removes the full result. The raw values need no network. See [B1](https://github.com/stellar-readback/readback-core/blob/main/docs/ARCHITECTURE.md#121-what-would-break), [R5](https://github.com/stellar-readback/readback-core/blob/main/docs/PRD.md#4-requirements), [S3](https://github.com/stellar-readback/readback-core/blob/main/docs/PRD.md#5-safety-requirements).
  - Owner: agent, after a person agrees. Size: medium. Depends on: nothing.
  - Done when: A test with no server prints each argument of the call and the network error. A script can see the error from the exit code.

- [x] **CLI-6: Show that a token or label request failed**
  - What: Print the new mark or reason of core.
  - Why: Now the exit code is 0 and there is no error. See [B2](https://github.com/stellar-readback/readback-core/blob/main/docs/ARCHITECTURE.md#121-what-would-break), [S10](https://github.com/stellar-readback/readback-core/blob/main/docs/PRD.md#5-safety-requirements).
  - Owner: agent. Size: small. Depends on: [CORE-6](https://github.com/stellar-readback/readback-core/blob/main/ROADMAP.md#m1-correct-and-honest-results).
  - Done when: A test with a failed token request prints that the scale could not be read.

- [x] **CLI-7: Print the correct counts**
  - What: Print the new count of members. Do not call a list position that is not in the call a value.
  - Why: A hidden member has no caution, and a complete call has a false one. See [E2](https://github.com/stellar-readback/readback-core/blob/main/docs/ARCHITECTURE.md#122-edge-cases-we-miss), [E6](https://github.com/stellar-readback/readback-core/blob/main/docs/ARCHITECTURE.md#122-edge-cases-we-miss).
  - Owner: agent. Size: small. Depends on: [CORE-4](https://github.com/stellar-readback/readback-core/blob/main/ROADMAP.md#m1-correct-and-honest-results), [CORE-5](https://github.com/stellar-readback/readback-core/blob/main/ROADMAP.md#m1-correct-and-honest-results).
  - Done when: Tests cover a hidden struct member and a list that is shorter than the labels.

- [x] **CLI-8: Print the mark of an unverified token in the sentence**
  - What: Use the new sentence of core, and print the contract ID of the token.
  - Why: The mark is only beside the field now. See [E4](https://github.com/stellar-readback/readback-core/blob/main/docs/ARCHITECTURE.md#122-edge-cases-we-miss), [R9](https://github.com/stellar-readback/readback-core/blob/main/docs/PRD.md#4-requirements).
  - Owner: agent. Size: small. Depends on: [CORE-7](https://github.com/stellar-readback/readback-core/blob/main/ROADMAP.md#m1-correct-and-honest-results).
  - Done when: A test shows the mark and the contract ID in the output for a person.

- [x] **CLI-9: Add a caution when a different account pays**
  - What: Compare the address that approves with the source of the operation. For a rule with no `auth`, do not say who pays. Decide also how to show a receiver that is not the source: this is normal in a transfer, but not when a person takes out their own money.
  - Why: The sentence is the same when the money comes from a different account. See [E3](https://github.com/stellar-readback/readback-core/blob/main/docs/ARCHITECTURE.md#122-edge-cases-we-miss).
  - Owner: agent, after a person agrees. Size: small. Depends on: [CORE-8](https://github.com/stellar-readback/readback-core/blob/main/ROADMAP.md#m1-correct-and-honest-results).
  - Done when: Tests cover the same account, a different account and a rule with no `auth`.

- [x] **CLI-10: Read the review files: status and contracts**
  - What: Read the review files from a folder. Show the status "draft" for each described call. Name the project only if the contract ID is in the `contracts` list of the review. If not, say that the labels are for the same code in another contract.
  - Why: The CLI never says that labels are a draft. A label file is for the code, and more than one contract can have this code. See [E5](https://github.com/stellar-readback/readback-core/blob/main/docs/ARCHITECTURE.md#122-edge-cases-we-miss), [E11](https://github.com/stellar-readback/readback-core/blob/main/docs/ARCHITECTURE.md#122-edge-cases-we-miss), [R28](https://github.com/stellar-readback/readback-core/blob/main/docs/PRD.md#4-requirements).
  - Owner: agent, after a person agrees. Size: medium. Depends on: nothing.
  - Done when: Tests cover a contract in the list, a contract that is not in the list, and a call with no review file.

- [x] **CLI-11: Stop when `--rpc-url` is for a different network**
  - What: Ask the server for its network one time when a person gives `--rpc-url`.
  - Why: Now a correct asset can look false, because the server is for another network. See [B5](https://github.com/stellar-readback/readback-core/blob/main/docs/ARCHITECTURE.md#121-what-would-break), [S10](https://github.com/stellar-readback/readback-core/blob/main/docs/PRD.md#5-safety-requirements).
  - Owner: agent. Size: small. Depends on: [CORE-12](https://github.com/stellar-readback/readback-core/blob/main/ROADMAP.md#m1-correct-and-honest-results).
  - Done when: A test with a server for testnet and the default network gives exit code 2 and a message that names both networks.

## M2: Complete reading

A person must see all parts of the transaction before they sign.

- [x] **CLI-12: Print the fee, the memo and the time limits**
  - What: Print them for each transaction. Print also when a transaction has no memo or no time limit.
  - Why: A person must see them before they sign. See [E1](https://github.com/stellar-readback/readback-core/blob/main/docs/ARCHITECTURE.md#122-edge-cases-we-miss).
  - Owner: agent. Size: small. Depends on: [CORE-14](https://github.com/stellar-readback/readback-core/blob/main/ROADMAP.md#m2-complete-reading).
  - Done when: Tests cover each type of memo, a fee-bump transaction and a transaction with no time limit.

- [x] **CLI-13: Print the explanation of classic operations**
  - What: Print the new explanation of core for payments, new accounts, trustlines, settings and merges.
  - Why: Now the CLI prints only raw contents and a note. See [R14](https://github.com/stellar-readback/readback-core/blob/main/docs/PRD.md#4-requirements), [R15](https://github.com/stellar-readback/readback-core/blob/main/docs/PRD.md#4-requirements).
  - Owner: agent. Size: medium. Depends on: [CORE-15](https://github.com/stellar-readback/readback-core/blob/main/ROADMAP.md#m2-complete-reading), [CORE-16](https://github.com/stellar-readback/readback-core/blob/main/ROADMAP.md#m2-complete-reading).
  - Done when: A test for each operation shows the accounts, the asset with its issuer, and the amount.

- [x] **CLI-14: Print the delegate accounts of a permission**
  - What: Print each delegate below the main account.
  - Why: They are not in the result now. See [E12](https://github.com/stellar-readback/readback-core/blob/main/docs/ARCHITECTURE.md#122-edge-cases-we-miss), [R7](https://github.com/stellar-readback/readback-core/blob/main/docs/PRD.md#4-requirements).
  - Owner: agent. Size: small. Depends on: [CORE-17](https://github.com/stellar-readback/readback-core/blob/main/ROADMAP.md#m2-complete-reading).
  - Done when: A test with two delegates prints both addresses.

## M3: Reviews, quality and browsers

People check the labels and the words, and the tests cover more cases.

- [x] **CLI-15: Show all of `readback show` in the selected language**
  - What: Put the fixed text of `show` in one place, in English, Spanish and French.
  - Why: With `--locale`, the output has two languages. Do it after the new texts of M1 and M2, so that nobody translates them two times. See [R18](https://github.com/stellar-readback/readback-core/blob/main/docs/PRD.md#4-requirements), [cli issue 1](https://github.com/stellar-readback/readback-cli/issues/1).
  - Owner: agent. Size: medium. Depends on: CLI-5, CLI-6, CLI-7, CLI-8, CLI-9, CLI-10, CLI-12, CLI-13, CLI-14.
  - Done when: All points in "Done when" of the GitHub issue are complete.

- [x] **CLI-16: Use the full English pack without `--locale`**
  - What: Decide how the CLI gets the pack of `readback-labels`, then use it by default.
  - Why: The CLI knows 5 sentences now. The labels repo has 24 intents. See [O4](https://github.com/stellar-readback/readback-core/blob/main/docs/ARCHITECTURE.md#123-what-is-overengineered).
  - Owner: agent, after a person agrees. Size: small. Depends on: nothing.
  - Done when: A test of a lending pool call with no `--locale` gives the title from the full pack.

- [x] **CLI-17: Check the form of a phrase pack**
  - What: Check each intent, label and reason before the first output.
  - Why: A pack with no title stops the CLI in the middle of the output. See [B14](https://github.com/stellar-readback/readback-core/blob/main/docs/ARCHITECTURE.md#121-what-would-break).
  - Owner: agent. Size: small. Depends on: nothing.
  - Done when: A test with a pack that has no title gives exit code 2, one clear message and no other output.

- [x] **CLI-18: Read the transaction from standard input**
  - What: Permit `-` or a pipe in place of the argument. Use the same checks for a secret and a hash.
  - Why: An argument stays in the history of the terminal, and it can be too long. See [E17](https://github.com/stellar-readback/readback-core/blob/main/docs/ARCHITECTURE.md#122-edge-cases-we-miss).
  - Owner: agent, after a person agrees. Size: small. Depends on: CLI-3.
  - Done when: Tests cover a transaction, a secret key and a hash from standard input.
  - Scaffold: `src/input.ts`, `tests/unit/input.test.ts`

- [x] **CLI-19: Print facts about extreme values**
  - What: Use the texts and rules of the web task for the output of `show`.
  - Why: A number with 39 digits does not tell a person that there is no practical limit. See [E9](https://github.com/stellar-readback/readback-core/blob/main/docs/ARCHITECTURE.md#122-edge-cases-we-miss).
  - Owner: agent. Size: small. Depends on: [WEB-23](https://github.com/stellar-readback/readback-web/blob/main/ROADMAP.md#m3-reviews-quality-and-browsers).
  - Done when: Tests cover the same cases as the web task.

- [x] **CLI-25: Keep the rules for secrets the same in cli and web**
  - What: Use one shared function, or add a test that gives the same texts to both copies.
  - Why: `src/secrets.ts` here and `lib/input.ts` in `readback-web` have the same rules in two copies. A change in one copy can miss the other. See [S9](https://github.com/stellar-readback/readback-core/blob/main/docs/PRD.md#5-safety-requirements).
  - Owner: agent, after a person agrees. A shared function is a new public export of core. Size: small. Depends on: CLI-4.
  - Done when: There is one function, or a test fails when the two copies give a different answer.

- [x] **CLI-26: Do not print a secret key from a file**
  - What: Look for a secret key in the contents and the names of the files that `check` reads. Do not repeat it in the report.
  - Why: If a label file has a key as a function name, a JSON key or a value, the report prints it. CLI-3 is only about arguments. See [S9](https://github.com/stellar-readback/readback-core/blob/main/docs/PRD.md#5-safety-requirements).
  - Owner: agent. Size: small. Depends on: CLI-3.
  - Done when: Tests with a made-up key in a function name, an unknown JSON key, a value and a file name show that the key is in no output.

## M4: Release

Core comes first, because the CLI needs it from npm.

- [ ] **CLI-20: Use core from npm in the package**
  - What: Change `file:../readback-core` to a version number. Decide how developers use a local core after that.
  - Why: The CLI does not start when it comes from its npm package. See [B3](https://github.com/stellar-readback/readback-core/blob/main/docs/ARCHITECTURE.md#121-what-would-break), [R36](https://github.com/stellar-readback/readback-core/blob/main/docs/PRD.md#4-requirements).
  - Owner: agent, after a person agrees. Size: small. Depends on: [CORE-28](https://github.com/stellar-readback/readback-core/blob/main/ROADMAP.md#m4-release).
  - Done when: `package.json` has a version of `stellar-readback` that is on npm, and the steps in the README work.

- [ ] **CLI-21: Test the packed file of the CLI in CI**
  - What: Run `npm pack`, install the file in an empty folder, and run `readback --help` and one offline check.
  - Why: The tests run `dist/main.js` in the repo, so they do not find this problem. See [B3](https://github.com/stellar-readback/readback-core/blob/main/docs/ARCHITECTURE.md#121-what-would-break), [R36](https://github.com/stellar-readback/readback-core/blob/main/docs/PRD.md#4-requirements).
  - Owner: agent, after a person agrees. Size: small. Depends on: CLI-20, [CORE-1](https://github.com/stellar-readback/readback-core/blob/main/ROADMAP.md#m1-correct-and-honest-results).
  - Done when: CI fails if the installed command does not start.
  - Scaffold: `tests/package/`

- [ ] **CLI-22: Publish the CLI 0.1.0**
  - What: Publish `stellar-readback-cli`, make the git tag `v0.1.0`, and write the date in `CHANGELOG.md`. An agent can prepare the files.
  - Why: The Action and other people need a version from npm. See [R36](https://github.com/stellar-readback/readback-core/blob/main/docs/PRD.md#4-requirements).
  - Owner: person. Size: small. Depends on: CLI-1, CLI-21, CLI-4, CLI-15.
  - Done when: `npx stellar-readback-cli --help` works in an empty folder.

- [ ] **CLI-23: Test the GitHub Action, and document it again**
  - What: Run the Action on a correct and an incorrect label file. Then put the example back in the README.
  - Why: The Action was never run with a package from npm. See [R22](https://github.com/stellar-readback/readback-core/blob/main/docs/PRD.md#4-requirements).
  - Owner: agent. Size: small. Depends on: CLI-22.
  - Done when: One workflow run passes for a correct file, and one step fails for an incorrect file. This task has the links.

## M5: Later

These tasks are not necessary for "100% ready".

- [x] **CLI-24: Replace "SPEC section" in the test comments**
  - What: Write the section of the standard, or the requirement in the PRD, in place of "SPEC section" and "SPEC rule".
  - Why: The comments name an old plan that is not in the repos.
  - Owner: agent. Size: small. Depends on: nothing.
  - Done when: A search for "SPEC section" and "SPEC rule" in `tests/` finds nothing, and the tests pass.

- [x] **CLI-27: Show path payments and offers**
  - What: Print the new explanations of core, and accept an operation type that this version does not know.
  - Why: They are 82% of the classic operations in a sample of one day. See [D31](https://github.com/stellar-readback/readback-core/blob/main/docs/Decision.md#d31-an-application-shows-an-operation-type-that-it-does-not-know-as-raw-contents).
  - Owner: agent. Size: medium. Depends on: CORE-36.
  - Done when: Tests cover each type in three languages, and an unknown type shows its raw contents.

## Tasks for a person

An agent must not do these: CLI-1, CLI-22.

## Change log

| Date | Task | What changed |
|---|---|---|
| 2026-12-30 | None | Made this file |
| 2026-12-30 | CLI-3, CLI-4, CLI-7, CLI-9, CLI-10, CLI-12, CLI-13, CLI-15, CLI-16, CLI-17, CLI-18, CLI-19, CLI-21 | Added scaffold files: draft types, notes and `it.todo` tests. No task is complete, and no behavior changed |
| 2026-12-30 | CLI-3 | Done. All commands look for a secret key first, and error messages do not repeat an incorrect argument |
| 2026-12-30 | CLI-25 | New task: two copies of the rules for secrets |
| 2026-12-30 | CLI-3, CLI-4, CLI-26 | Messages also hide a damaged or divided key. CLI-4 now includes words and hex keys in the form of a path. New task CLI-26: a key inside a file |
| 2026-12-30 | CLI-2, CLI-4, CLI-17, CLI-24, CLI-26 | Done. Removed pre-release Action YAML snippet from README (CLI-2), added recovery-word detection and divided-hex path hiding (CLI-4), implemented phrase-pack validation in `src/phrase-pack.ts` (CLI-17), replaced "SPEC section" test comments (CLI-24), and redacted secret keys in checked label files and file names (CLI-26) |
| 2026-12-30 | CLI-5..11 | Done. Printed raw call alongside network errors with exit code 2 (CLI-5), noted failed token scale requests (CLI-6), implemented `src/cautions.ts` for hidden members, out-of-bounds list fields and different-payer cautions (CLI-7, CLI-9), printed inline unverified token mark and full contract ID (CLI-8), implemented `src/reviews.ts` with `--reviews` and sibling `reviews/` auto-discovery (CLI-10), and verified `--rpc-url` network passphrase via `getNetwork` (CLI-11) |
| 2026-12-30 | CLI-12..15 | Done. Printed transaction fee, memo, time/ledger/sequence limits and extra signers in `src/print/conditions.ts` (CLI-12), explained classic operations (`payment`, `createAccount`, `changeTrust`, `setOptions`, `accountMerge`) in `src/print/operations.ts` (CLI-13), printed recursive delegate accounts on permissions in `src/show.ts` (CLI-14), and localized all fixed `readback show` output in English, Spanish and French in `src/messages.ts` (CLI-15) |
| 2026-12-30 | CLI-18, CLI-19, CLI-25 | Done: `readback show` reads standard input (CLI-18), and one list of texts in the core tests checks the rules for secrets in cli and web (CLI-25). CLI-19 is complete except for the end ledger |
| 2026-12-30 | CLI-13 | Corrected: `show` gives the reason when an operation has a value that Readback does not know, in three languages |
| 2026-12-31 | CLI-16, CLI-19 | Done: bundled the full 24-intent English phrase pack in `src/default-pack.ts` via `defaultPack()` when `--locale` is omitted (CLI-16), and added best-effort `fetchLatestLedger` end-ledger facts (past / approximate duration in en, es, fr) beside `Expires (ledger)` fields and permission expiration lines (CLI-19) |
| 2026-12-31 | [CORE-33](https://github.com/stellar-readback/readback-core/blob/main/ROADMAP.md#m5-later) | CI gives a warning when a pull request does not change `ROADMAP.md`. It does not stop the pull request |
| 2026-12-31 | CLI-16 | The project owner accepted the copy of the English texts ([D29](https://github.com/stellar-readback/readback-core/blob/main/docs/Decision.md#d29-the-cli-holds-a-copy-of-the-full-english-texts)). CI now has `readback-labels`, and a test compares the copy with `phrases/en.json` |
| 2026-12-31 | CLI-16 | Updated the copy of the English texts after a check of the Blend source code |
| 2026-12-31 | CLI-27 | Showed path payments and offers in three languages. Updated the copy of the English texts |
| 2026-12-31 | [CORE-39](https://github.com/stellar-readback/readback-core/blob/main/ROADMAP.md) | CI tests with the branch of a sibling repo when that repo has an open pull request from a branch with the same name |
| 2026-12-31 | CLI-16, CLI-23 | Added `--annotations` in `check`, local `--wasm` and `annotations` inputs in `action.yml`, `docs/github-check.md`, and synced `src/default-pack.ts` with `readback-labels/phrases/en.json` (DeFindex vault) |
| 2027-01-01 | None | Solved issues `#16`–`#21`: `--version`, `show --json` draft/review metadata, `init --out <folder>`, localized account flags, `check` unlabelled function counts, and `--network-passphrase` |
| 2026-12-31 | - | Contributors do not change this file now. Added setup steps, a picture or an example, and links to the README and `CONTRIBUTING.md` |
