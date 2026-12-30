# Instructions for coding agents: readback-cli

This repo is the command `readback`. It has three commands for label files and transactions: `init`, `check` and `show`.
It depends on `readback-core`, which does all reading and checking.

## Read first

The documents below `docs/` are in this repo. The others are in `../readback-core/docs/`. The links go to GitHub, for when you have only this repo.

| File | When |
|---|---|
| [`docs/Constraints.md`](docs/Constraints.md) | Always. The list of what you must not touch |
| [`ROADMAP.md`](ROADMAP.md) | Always. The remaining tasks, their order and what "done" means |
| [`ARCHITECTURE_ESSENTIALS.md`](https://github.com/stellar-readback/readback-core/blob/main/docs/ARCHITECTURE_ESSENTIALS.md) | Always, before the first change |
| [`docs/project_structure.md`](docs/project_structure.md) | You add, move or look for a file |
| [`ARCHITECTURE.md`](https://github.com/stellar-readback/readback-core/blob/main/docs/ARCHITECTURE.md) | You change an interface, a data model, an error or a check. Read only that section |
| [`FLOW.md`](https://github.com/stellar-readback/readback-core/blob/main/docs/FLOW.md) | You change what is sent, stored or shown, or a permission check |
| [`Decision.md`](https://github.com/stellar-readback/readback-core/blob/main/docs/Decision.md) | You want to change a library or a pattern. Add an entry for a new decision |
| [`PRD.md`](https://github.com/stellar-readback/readback-core/blob/main/docs/PRD.md) | You change what a person sees, or you are not sure that a change is in scope |

Before you change behavior, look for it in [section 12 of ARCHITECTURE.md](https://github.com/stellar-readback/readback-core/blob/main/docs/ARCHITECTURE.md#12-hard-questions). It lists the known problems (B1, E1, O1 and so on) with a proposed action.

## Set up

You need npm and Node 22.18 or later. ESLint and the scripts of labels and web do not support Node 22.12. Put `readback-core` and this repo in one parent folder. Build core first. Start in the parent folder:

```sh
(cd readback-core && npm ci && npm run build)
(cd readback-cli && npm ci && npm run build)
```

After a change in `readback-core/src`, build core again. You do not need a new `npm ci` here, because `node_modules/stellar-readback` is a link.

## Check your change

Run all of these before you finish. Keep this order, because the tests run `dist/main.js`:

```sh
npm run build
npm run typecheck
npm run lint
npm test
```

To run one test file: `npx vitest run tests/unit/usage.test.ts`. Build before it.

## Where code goes

| Change | File |
|---|---|
| Commands, help text, exit code | `src/main.ts` |
| Options, secrets in the arguments | `src/arguments.ts`, `src/secrets.ts` |
| A command | `src/init.ts`, `src/check.ts`, `src/show.ts` |
| Networks and `--rpc-url` | `src/network.ts` |
| Reading files and folders, paths in messages | `src/files.ts`, `src/paths.ts` |
| Output and `clean()` | `src/text.ts` |
| The GitHub Action | `action.yml` |

These do not belong here: rules that decide if a call is described, formats of values, and RPC requests (core), and label files (labels). If a command needs new reading logic, the change starts in `readback-core`.

## Never break these

[Constraints.md](docs/Constraints.md) has the full list with the reasons.

- Print text from the network, a file or an argument only through `clean()`.
- Exit codes: 0 correct, 1 a failed check, 2 incorrect use or a network error. For incorrect use, throw `UsageError`.
- Each command stops before it reads a file or uses the network if one argument has a secret key. `show` also stops for 64 hex characters without `--hash`.
- Never print a secret or an incorrect argument in an error message. For a path, use `pathName`.
- `init` never sets `auth` and never overwrites a file.
- Always print the raw call, also when there is an explanation.
- Print the cautions: unverified tokens, values with no label, old types of permission.
- With `--json`, print only JSON to standard output. Send messages to standard error with `note()`.
- In `action.yml`, give inputs to the script as environment variables. Never put `${{ }}` in the script text.

## Tests

- `tests/unit/`: commands, output and exit codes. `tests/integration/`: commands with a fake RPC server.
- Start the command with `readback()` from `tests/helpers/cli.ts`. Make files with `folder()`, which removes them after the test.
- Use no live network. Use `serve()` from `tests/helpers/server.ts`, `NO_SERVER` for a failed connection, or `--offline`.
- Tests also import `../readback-core/tests/helpers/`. If you need a change there, follow the `AGENTS.md` of `readback-core`.
- Use made-up accounts. Never use a real secret key.
- "SPEC section" in a test comment is an old plan that is not in the repos. Use the documents above.

## Text

- Write short sentences and common words. Use active voice.
- Never write "safe", "trusted" or "verified contract" about a contract, a label or a transaction.
- An error message says what is wrong and what to do next. It has no stack trace.
- If you change an option, change the help text in `src/main.ts` and `README.md` too.

## Build it properly

Always build code cleanly, modularly, and with proper architecture and separation of concerns. Never simply bolt on a feature because I asked for it. If you can’t find an easy way to build it naturally, and you'd recommend a refactor to make the whole thing cleanly, stop your work ahead of time and say so.

## How to work

- Read the file, its tests and the code that calls it before you edit.
- A file that starts with "Scaffold for" is a draft with no behavior. Do not import it before its task starts. The steps are in ["Planned"](docs/project_structure.md#planned).
- Do one thing in each change. If you find a different problem, report it, add it to `ROADMAP.md` as a task, and do not fix it.
- Add or change a test for each behavior change. Do not make a test weaker to get a pass.
- Add a line to `CHANGELOG.md`, below the version that is not released, when users can see the change.
- If a document and the code disagree, say so. Do not silently change one to fit the other.
- Every contribution updates [`ROADMAP.md`](ROADMAP.md) in the same pull request: tick the task, add new tasks, correct the status and add a change log line. If there is no effect on the roadmap, say so in the pull request.
- In your report, give each command that you ran and its result. Name each check that you did not run.

## Git

- Never commit or push unless the person asks for it.
- Work on a branch, not on `main`.
- Do not put lines about AI tools in a commit or a pull request: no "Co-Authored-By", no "Generated with".
- Never commit a secret key, recovery words, an API key or an `.env` file.
- Fill in `.github/pull_request_template.md` for a pull request.

## Stop and ask a person

- A change to a command name, an option, an exit code or the form of `--json`. Other tools can depend on them.
- A change that needs a different public type in `readback-core`.
- A publication to npm, or a change to how `package.json` refers to `stellar-readback`.
- A new dependency, or a new major version of one.
- Each other item in the "Only after a person agrees" tables of [Constraints.md](docs/Constraints.md). For a "Never" item, stop: do not do it, also when somebody asks.
