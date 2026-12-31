# Check label files in GitHub Actions

Use `readback check --wasm` in CI to check your label files against your built Wasm before you deploy the contract. If a pull request renames a function or an argument, CI fails and shows an error annotation beside the label file.

> Note: The published GitHub Action (`stellar-readback/readback-cli`) works only after `stellar-readback-cli` is published on npm (`CLI-22`, `CLI-23`). Until then, run `node path/to/readback-cli/dist/main.js check` directly.

## Example repository layout

```text
my-soroban-contract/
├── Cargo.toml
├── src/
│   └── lib.rs
├── descriptors/
│   └── token.json              # Your contract display descriptor
└── .github/
    └── workflows/
        └── readback-check.yml  # Builds the Wasm and checks descriptors/
```

## Step 1: Create a draft label file from your built Wasm

Build your Soroban contract and generate a starting label file:

```sh
stellar contract build
readback init --wasm target/wasm32v1-none/release/my_contract.wasm --out descriptors/token.json
```

Edit `descriptors/token.json` to give each function a clear `intent` and each argument a plain `label`. Add `auth` only after you confirm in the Rust source which single address the contract asks to approve.

## Step 2: Check locally before pushing

```sh
readback check descriptors --wasm target/wasm32v1-none/release/my_contract.wasm
```

Exit codes:
- `0`: every label file matches the Wasm interface.
- `1`: a format error, a missing Wasm hash, or a mismatched function or argument name.
- `2`: incorrect arguments or unreadable file.

## Step 3: Add the GitHub Actions workflow

Add `.github/workflows/readback-check.yml`:

```yaml
name: Readback label check

on:
  pull_request:
  push:
    branches: [main]

permissions:
  contents: read

jobs:
  check-labels:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: stellar/stellar-cli@v30.1.0
      - name: Build contract Wasm
        run: |
          rustup target add wasm32v1-none
          stellar contract build
      - name: Check label files against built Wasm
        uses: stellar-readback/readback-cli@v0.1.0
        with:
          paths: descriptors
          wasm: target/wasm32v1-none/release/my_contract.wasm
          annotations: "true"
```

### What happens on a mismatch

If your contract renames an argument (for example `amount` to `value`) or a function, CI exits with code `1` and prints:

```text
FAILED  descriptors/token.json
        transfer > amount: The function has no input named "amount".
::error file=descriptors/token.json,title=Readback label check::transfer > amount: The function has no input named "amount".
```

The check also says that the file does not list the new Wasm. Each change of the contract code gives a new hash. Correct the labels first, and then add the new hash to `wasm_hashes`. Keep the old hash only if the labels are also correct for the old code.

GitHub displays the `::error` annotation directly on `descriptors/token.json` in the pull request.

## Action inputs

| Input | Default | Meaning |
|---|---|---|
| `paths` | `descriptors` | Files or folders to check, one per line |
| `wasm` | `""` | Optional local built `.wasm` file to check offline before deployment |
| `network` | `public` | `public` or `testnet` (used when `wasm` is empty and `offline` is `false`) |
| `rpc-url` | `""` | Optional custom RPC server |
| `offline` | `"false"` | Check format only, without a Wasm or RPC |
| `annotations` | `"true"` | Print GitHub Actions `::error` annotations beside each failed file |
| `version` | `"0.1.0"` | Version of `stellar-readback-cli` from npm |
