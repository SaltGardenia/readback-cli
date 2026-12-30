# How to help

Thank you for your interest. Small changes are welcome, and corrections of words are as useful as code.

1. Look at [ROADMAP.md](ROADMAP.md) and the open issues, or open one. For a large change, open an issue before you start.
2. Make your change on a branch.
3. Run the checks below.
4. Update [ROADMAP.md](ROADMAP.md) in the same pull request. Tick the task, add new tasks that you found, correct the status and add a line to the change log. If there is no effect on the roadmap, say so in the pull request.
5. Open a pull request. Say what you changed and how you checked it.

For the place of each file, see [project structure](docs/project_structure.md). If you use an AI agent, it must follow [AGENTS.md](AGENTS.md) and [Constraints.md](docs/Constraints.md).

## Checks

```sh
npm run build
npm run typecheck
npm run lint
npm test
```

This repo uses `readback-core` through `file:../readback-core`. Put the two repos in one parent folder. CI does the same: it checks out `readback-core` from the same GitHub owner into a folder beside this one.

## Rules for this repo

- Text from the network and from files is untrusted. Print it through `clean()` in `src/text.ts`.
- Keep the exit codes: 0 correct, 1 a failed check, 2 incorrect use or a network error.

Add a test when you change behavior. Add a line to `CHANGELOG.md` when users can see the change. Your contribution has the Apache-2.0 license.
