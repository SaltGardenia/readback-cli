# Changes

## 0.1.0 (not released)

- The commands `init`, `check` and `show`.
- `show` needs `--hash` before it sends a transaction hash, because a private key can look the same.
- Each command stops if one argument has a secret key. The output does not repeat the key.
- Error messages do not repeat an incorrect argument. They repeat a path only if it cannot be a secret.
- A GitHub Action for `check`.
