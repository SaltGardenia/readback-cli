# Test of the packed file

Scaffold for CLI-21. There is nothing here yet. Task: [ROADMAP.md](../../ROADMAP.md#m4-release).

What belongs here: a test that runs `npm pack`, installs the file in an empty folder, and runs `readback --help` and one offline check.

- It is not a unit or integration test, because it needs an installation from npm. It gets its own script in `package.json`.
- It must fail if the installed command does not start.
- It cannot pass before core is on npm (CLI-20).
