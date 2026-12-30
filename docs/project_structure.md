# Project structure: readback-cli

This repo is one npm package, `stellar-readback-cli`, with the command `readback`. For the task of each source file, see [ARCHITECTURE.md](https://github.com/stellar-readback/readback-core/blob/main/docs/ARCHITECTURE.md#2-components).

## Tree

```text
.
├── .github/
│   ├── ISSUE_TEMPLATE/        Forms for a problem and an idea
│   ├── pull_request_template.md
│   └── workflows/ci.yml       Builds core, then build, types, lint and tests
├── .editorconfig              Text format: UTF-8, LF, two spaces
├── .gitignore                 Files that git ignores
├── AGENTS.md                  Instructions for coding agents
├── CHANGELOG.md               Changes that users can see
├── CLAUDE.md                  Imports AGENTS.md
├── CODE_OF_CONDUCT.md         Rules for the community
├── CONTRIBUTING.md            How to help
├── LICENSE                    Apache-2.0
├── README.md                  How to use the three commands
├── ROADMAP.md                 Remaining tasks. Every contribution updates it
├── SECURITY.md                How to report a security problem
├── action.yml                 GitHub Action that runs "readback check" from npm
├── docs/
│   ├── Constraints.md         What an agent must not touch in this repo
│   └── project_structure.md   This file
├── eslint.config.js           Lint rules
├── package.json               The command "readback" is dist/main.js
├── package-lock.json
├── src/
│   ├── main.ts                Arguments, help text, exit code
│   ├── init.ts                Makes a draft label file
│   ├── check.ts               Checks label files
│   ├── show.ts                Prints a transaction or a permission
│   ├── network.ts             Networks and --rpc-url
│   ├── files.ts               Reads files, and finds .json files in folders
│   ├── arguments.ts           Reads the options. Messages never repeat an argument
│   ├── secrets.ts             Finds a secret key in the arguments
│   ├── paths.ts               Decides if a message can repeat a path
│   ├── text.ts                clean(), output functions, UsageError
│   ├── print/                 Scaffold: output for conditions and classic operations
│   ├── cautions.ts            Scaffold: facts that a person must know about a call
│   ├── input.ts               Scaffold: argument or standard input
│   ├── messages.ts            Scaffold: fixed text in three languages
│   ├── phrase-pack.ts         Scaffold: the phrase pack and its check
│   └── reviews.ts             Scaffold: review files of readback-labels
├── tests/
│   ├── helpers/
│   │   ├── cli.ts             Starts the built command, makes folders and sample files
│   │   └── server.ts          Local RPC server with data from readback-core/tests/helpers
│   ├── package/               Scaffold: test of the packed file
│   ├── integration/           Commands with the local RPC server
│   └── unit/                  Commands, output and exit codes
├── tsconfig.json              Types for src and tests
├── tsconfig.build.json        Build of src to dist
└── vitest.config.ts           Two test projects: unit and integration
```

## Files that a command makes

Do not edit these by hand.

| Path | Made by | In git |
|---|---|---|
| `dist/` | `npm run build`. The tests run it | No |
| `node_modules/` | `npm ci` | No |
| `package-lock.json` | `npm install` | Yes |

## Where new things go

| New thing | Place |
|---|---|
| A command | `src/<command>.ts`, and a case and the help text in `src/main.ts`. Ask first |
| An option for one command | `src/main.ts` and the file of the command. Ask first |
| An option for all commands that use the network | `src/network.ts` |
| Reading of a file | `src/files.ts` |
| A message about a path | `pathName` in `src/paths.ts` |
| A rule to find a secret | `src/secrets.ts`, and the same rule in `lib/input.ts` of `readback-web` |
| A rule about how a call is explained | `readback-core`, not here |
| A test with no server | `tests/unit/` |
| A test with contract data | `tests/integration/`, with `serve()` |

The working code in `src/` has no subfolders. `src/print/` is a scaffold. There are no label files in this repo.

## Planned

A scaffold file shows where planned work goes. It has draft types and open questions, but no behavior, and no working file imports it. The tests for it are only `it.todo` lines.

Use these steps to start such a task:

1. Read the open questions in the file. A person must answer them, and must agree to each change of a type that core exports.
2. Write the code and the tests. Replace each `it.todo` line with a real test.
3. Remove the "Scaffold" comment, the row in this table and the "Scaffold" line in `ROADMAP.md`.
4. Remove the path from `exclude` in `tsconfig.build.json`. That list keeps scaffold files out of `dist/`.

| Path | Task | State |
|---|---|---|
| `src/input.ts` | CLI-18 | scaffold |
| `src/reviews.ts` | CLI-10 | scaffold |
| `src/phrase-pack.ts` | CLI-16, CLI-17 | scaffold |
| `src/cautions.ts` | CLI-7, CLI-9, CLI-19 | scaffold |
| `src/messages.ts` | CLI-15 | scaffold |
| `src/print/conditions.ts` | CLI-12 | scaffold |
| `src/print/operations.ts` | CLI-13 | scaffold |
| `tests/unit/secrets.test.ts`: only the lines for recovery words | CLI-4 | scaffold |
| `tests/unit/input.test.ts`, `phrase-pack.test.ts`, `messages.test.ts`, `print/` | The task of the file with the same name | scaffold |
| `tests/integration/reviews.test.ts`, `cautions.test.ts` | The task of the file with the same name | scaffold |
| `tests/package/` | CLI-21 | scaffold |

### Tasks with no new file

These tasks change files that exist, so there is no scaffold for them.

| Task | File |
|---|---|
| CLI-4 | `src/secrets.ts`, `src/main.ts` |
| CLI-5, CLI-6, CLI-8, CLI-14 | `src/show.ts` |
| CLI-11 | `src/network.ts` and the commands that call it |
| CLI-20 | `package.json` |
| CLI-23 | `action.yml`, `README.md` |

The other tasks in [ROADMAP.md](../ROADMAP.md) are documents, settings, releases or decisions of a person.
