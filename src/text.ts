/**
 * Makes untrusted text correct for a terminal. Control, bidirectional and other invisible
 * characters become visible escapes, so that a file or a contract cannot change the output.
 */
export function clean(text: string): string {
  return text.replace(/[\p{C}\p{Zl}\p{Zp}]/gu, (c) => `\\u{${(c.codePointAt(0) ?? 0).toString(16)}}`);
}

export const out = (...lines: string[]): void => {
  for (const line of lines) process.stdout.write(`${line}\n`);
};

export const note = (...lines: string[]): void => {
  for (const line of lines) process.stderr.write(`${line}\n`);
};

/** Incorrect use, or a network error. The command stops with exit code 2. */
export class UsageError extends Error {}
