# readback-cli

[![CI](https://github.com/stellar-readback/readback-cli/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/stellar-readback/readback-cli/actions/workflows/ci.yml)
[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![Open the page](https://img.shields.io/badge/open-the_page-17529c.svg)](https://stellar-readback.vercel.app)

A label file tells a wallet how to show a contract call in plain words. This tool helps you to write a label file, to check it, and to see the result.

You do not need to know how Stellar stores its data. If you only want to read one transaction, `readback-web` is easier.

## Three commands

**Make a first label file from a contract.** The tool reads the contract and makes a draft. Then you improve the words. Pass a file path or an existing folder to `--out` (a folder writes `<wasm hash>.json` without overwriting).

```sh
readback init --contract CAG5LRYQ5JVEUI5TEID72EYOVX44TTUJT5BQR2J6J77FH65PCCFAJDDH --out router.json
```

**Check your label files.** The tool compares each name with the real contract or a locally built `--wasm` file, and reports how many contract functions have labels. A spelling mistake is an error. Add `--annotations` in GitHub Actions to place error annotations beside each file.

```sh
readback check descriptors
```

**Show a transaction.** Give the transaction text.

```sh
readback show <transaction> --descriptors descriptors
```

A part of the result:

```text
Swap 18389.4472224 VELO:GDM4…2M5M for at least 199.1239163 XLM
  You pay        18389.4472224 VELO:GDM4…2M5M
  Min. received  199.1239163 XLM
  Labels: Aquarius router. Draft: no person has reviewed them.
  +2 more in the raw call
```

You can also use a pipe. Then the transaction is not in the history of the terminal.

```sh
readback show --descriptors descriptors < transaction.txt
```

For a recent transaction, you can give its hash with `--hash`. The network server gets the hash. A private key can look the same as a hash, so without `--hash` the tool stops and sends nothing.

```sh
readback show --hash <transaction hash> --descriptors descriptors
```

If a transaction failed on the network, the first line says so.

For a local or custom network, pass both `--rpc-url` and `--network-passphrase`:

```sh
readback show <transaction> --rpc-url http://localhost:8000/soroban/rpc --network-passphrase "Standalone Network ; February 2017"
```

With `show --json`, the output includes a top-level `labels` object keyed by Wasm hash (`name`, `status`, and `source`; `status` is `null` when no review file exists). With `--hash --json`, it also includes top-level `ledger` and `successful` fields.

`readback --help` shows all options, and `readback --version` prints the version and draft standard commit. The exit code is 0 for correct, 1 for a failed check, and 2 for incorrect use or a network error.

## Two rules

- Never give a secret key to this tool, or to any other tool. If you do, it stops and does not print the key. Then clear the history of your terminal.
- Set `auth` in a label file only after you read the source code of the contract. The tool cannot check this statement.

## Install

The package is not on npm yet. Build it from the source (see below), and then run `node dist/main.js`.

## Check label files in GitHub Actions

`action.yml` runs `readback check` with optional local `--wasm` and `--annotations` inputs. See [docs/github-check.md](docs/github-check.md) for the workflow guide and repository layout. The Action gets the CLI from npm, so live runs work only after the package is published.

## Status

This is version 0.1.0. It follows a **draft** standard, the Stellar proposal "Contract Display Descriptors", at commit `19e64bc5f3f48b5ee204181e1745c24640f58653`. The draft can change. Nobody outside the project has audited this code.

## For developers

To use this package, you need Node 22.12 or later. To develop it, you need Node 22.18 or later. This repo uses `readback-core` through `file:../readback-core`. Put the two repos in one parent folder. CI does the same: it checks out `readback-core` from the same GitHub owner into a folder beside this one.

```sh
# in the parent folder of the repos
cd readback-core && npm ci && npm run build && cd ..
cd readback-cli && npm ci && npm run build
```

| Command | What it does |
|---|---|
| `npm run build` | Makes `dist/` |
| `npm run typecheck` | Checks the types |
| `npm run lint` | Checks the code style |
| `npm test` | Runs the unit and integration tests |

The unit tests run `dist/main.js`, so build before you test.

More documents: [roadmap](ROADMAP.md), [project structure](docs/project_structure.md), [constraints for AI agents](docs/Constraints.md), [architecture](https://github.com/stellar-readback/readback-core/blob/main/docs/ARCHITECTURE.md), [data flow](https://github.com/stellar-readback/readback-core/blob/main/docs/FLOW.md) and [decisions](https://github.com/stellar-readback/readback-core/blob/main/docs/Decision.md).

## Help

You can help with code, labels or words. [CONTRIBUTING.md](CONTRIBUTING.md) has the setup in one block, and the [open issues](https://github.com/stellar-readback/readback-cli/issues) say what is necessary.

| Maintainer | Questions | Security problems |
|---|---|---|
| [@Teescom](https://github.com/Teescom) | [Open an issue](https://github.com/stellar-readback/readback-cli/issues/new/choose) | [Report in private](https://github.com/stellar-readback/readback-cli/security/advisories/new) |

## The four repos

| Repo | What it is |
|---|---|
| [`readback-core`](https://github.com/stellar-readback/readback-core) | The library that reads a call and explains it |
| [`readback-cli`](https://github.com/stellar-readback/readback-cli) | The command line tool to write, check and use label files |
| [`readback-labels`](https://github.com/stellar-readback/readback-labels) | The label files, with the evidence for each one |
| [`readback-web`](https://github.com/stellar-readback/readback-web) | The web page for everybody |

## License

Apache-2.0. See [LICENSE](LICENSE).
