import { en, type PhrasePack, type ReasonCode } from "stellar-readback";
import { readText } from "./files.ts";
import { pathName } from "./paths.ts";
import { UsageError } from "./text.ts";

const REASON_CODES = Object.keys(en.reasons) as ReasonCode[];

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** One incorrect value. `path` is, for example, ["intents", "Send tokens", "title"]. */
export interface PackIssue {
  path: string[];
  message: string;
}

/** Checks the form of a phrase pack before `show` prints any output. */
export function checkPack(value: unknown): { ok: true; pack: PhrasePack } | { ok: false; issues: PackIssue[] } {
  if (!isRecord(value)) {
    return { ok: false, issues: [{ path: [], message: 'It needs "intents", "labels" and "reasons".' }] };
  }
  const issues: PackIssue[] = [];
  const { intents, labels, reasons } = value;

  if (!isRecord(intents)) {
    issues.push({ path: ["intents"], message: 'It needs an "intents" object.' });
  } else {
    for (const [name, entry] of Object.entries(intents)) {
      if (!isRecord(entry)) {
        issues.push({ path: ["intents", name], message: 'Each intent must be an object with a text "title".' });
        continue;
      }
      if (typeof entry["title"] !== "string") {
        issues.push({ path: ["intents", name, "title"], message: 'Each intent must have a text "title".' });
      }
      if (entry["sentence"] !== undefined && typeof entry["sentence"] !== "string") {
        issues.push({ path: ["intents", name, "sentence"], message: 'The "sentence" of an intent must be text.' });
      }
    }
  }

  if (!isRecord(labels)) {
    issues.push({ path: ["labels"], message: 'It needs a "labels" object.' });
  } else {
    for (const [name, text] of Object.entries(labels)) {
      if (typeof text !== "string") {
        issues.push({ path: ["labels", name], message: "Each label must be text." });
      }
    }
  }

  if (!isRecord(reasons)) {
    issues.push({ path: ["reasons"], message: 'It needs a "reasons" object.' });
  } else {
    for (const code of REASON_CODES) {
      if (!Object.hasOwn(reasons, code)) {
        issues.push({ path: ["reasons", code], message: `The "reasons" object is missing "${code}".` });
      } else if (typeof reasons[code] !== "string") {
        issues.push({ path: ["reasons", code], message: `The reason "${code}" must be text.` });
      }
    }
    for (const [code, text] of Object.entries(reasons)) {
      if (typeof text !== "string" && !REASON_CODES.includes(code as ReasonCode)) {
        issues.push({ path: ["reasons", code], message: "Each reason must be text." });
      }
    }
  }

  if (issues.length > 0) return { ok: false, issues };
  return { ok: true, pack: value as unknown as PhrasePack };
}

/** Reads and validates a phrase pack file from `--locale`. Stops with `UsageError` before any output. */
export function readPack(path: string): PhrasePack {
  const place = "the value of --locale";
  let value: unknown;
  try {
    value = JSON.parse(readText(path, place));
  } catch (error) {
    if (error instanceof UsageError) throw error;
    throw new UsageError(`This file is not JSON: ${pathName(path, place)}`);
  }
  const checked = checkPack(value);
  if (!checked.ok) {
    const detail = checked.issues[0]?.message ?? 'It needs "intents", "labels" and "reasons".';
    throw new UsageError(`This file is not a valid phrase pack: ${pathName(path, place)}. ${detail}`);
  }
  return checked.pack;
}

/**
 * Planned for CLI-16 (not implemented yet). Open question: where does the full English pack come from?
 * A copy in this package can become old. A package for `readback-labels` is a new dependency, so a person must decide.
 */
export type DefaultPack = () => PhrasePack;
