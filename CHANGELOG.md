# Changes

## 0.1.0 (not released)

- The commands `init`, `check` and `show`.
- `show` needs `--hash` before it sends a transaction hash, because a private key can look the same.
- Each command stops if one argument has a secret key or recovery words. The output does not repeat them.
- Error messages do not repeat an incorrect argument. They repeat a path only if it cannot be a secret, including divided hex keys and recovery-word paths.
- `check` refuses label files whose name or contents contain a secret key, without printing the key.
- `show --locale` checks the full form of a phrase pack before any output is printed.
- `show` prints the raw call alongside the network error (exit code 2) when RPC is unreachable, notes when a token scale request failed, shows hidden member and different-payer cautions, excludes out-of-bounds list positions from unlabelled parameter counts, displays unverified token contract IDs, and reads review files (`--reviews` or sibling `reviews/`) for draft status and project names.
- `show` prints transaction conditions (fee, fee-bump payer/inner fee, memo or "No memo", time limits or "No time limit", ledger limits, sequence rules, extra signers), explains classic operations (`payment`, `createAccount`, `changeTrust`, `setOptions`, `accountMerge`) with cautions and raw details, prints recursive delegate accounts on permissions, and localizes all fixed output in English, Spanish, and French with `--locale`.
- Commands verify `--rpc-url` against the selected network via `getNetwork` and stop with exit code 2 on mismatch.
- A GitHub Action for `check` (the copyable YAML example is held back from `README.md` until npm release).
- `readback show` reads the transaction from standard input, with `-` or a pipe.
- `show` says that an amount is 0 or the largest number, and that a time is in the past.
- `show` says when an operation has a value that this version does not know.
- `show` uses the full 24-intent English phrase pack by default when `--locale` is omitted (`CLI-16`).
- `readback init --out` takes a folder, and writes `<Wasm hash>.json` in it instead of saying that the folder exists.
- `readback --version` prints the version of the command and the SEP commit it follows, from any folder.
- `show` fetches the latest ledger (best-effort, for live transactions only) to show factual past / approximate duration notes beside `Expires (ledger)` fields and permission expiration ledgers in English, Spanish, and French (`CLI-19`).
- The English texts for a flash loan, a lending pool and backstop rewards are more exact, as in `readback-labels`.
- `show` explains path payments and offers in three languages, and shows all actions of a lending pool call in the sentence.
- An operation type that this version does not know shows its raw contents.
- Added `--annotations` to `readback check` for GitHub Actions pull-request file annotations, added `wasm` and `annotations` inputs to `action.yml` for checking against locally built Wasm files, and added `docs/github-check.md`. If the Wasm is new, the check still names each function and argument that does not fit.
- Added `labels` (and `--hash` `ledger`/`successful`) metadata in `show --json` (`#17`), unlabelled function coverage reporting in `check` (`#20`), and `--network-passphrase` with `--rpc-url` (`#21`).
- Simpler rules for contributors: one block of setup commands, and no change of `ROADMAP.md` in a pull request.
