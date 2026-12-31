import { type Issue, parseDescriptor, specFromWasm, validateDescriptor, validateStructure, wasmHash } from "stellar-readback";
import { fetchWasm } from "stellar-readback/rpc";
import type * as xdr from "@stellar/stellar-sdk/xdr";
import { jsonFiles, readBytes, readText } from "./files.ts";
import { chooseNetwork, type NetworkOptions, verifyNetwork } from "./network.ts";
import { hiddenPath } from "./paths.ts";
import { hasSecretKey } from "./secrets.ts";
import { clean, note, out, UsageError } from "./text.ts";

export interface Problem extends Issue {
  /** The function with the problem, or null for the full file. */
  function: string | null;
}
export interface FileReport {
  file: string;
  ok: boolean;
  /** The Wasm hashes whose interface was compared with this file. */
  checkedAgainst: string[];
  /** The Wasm hashes in this file whose interface was not available. */
  notChecked: string[];
  problems: Problem[];
}

type SpecSource = (hash: string) => Promise<{ spec: xdr.ScSpecEntry[] | null } | null>;

const secretReport = (file: string, message: string): FileReport => ({
  file,
  ok: false,
  checkedAgainst: [],
  notChecked: [],
  problems: [{ code: "secret_key", message, path: [], function: null }],
});

export async function checkText(file: string, text: string, specs: SpecSource): Promise<FileReport> {
  if (hasSecretKey([file])) {
    return secretReport(hiddenPath("a file"), "The file name looks like it contains a secret key. Remove it and never store a secret key in a label file.");
  }
  if (hasSecretKey([text])) {
    return secretReport(file, "This file contains text that looks like a secret key. Remove it and never store a secret key in a label file.");
  }
  const parsed = parseDescriptor(text);
  if (!parsed.ok) {
    return { file, ok: false, checkedAgainst: [], notChecked: [], problems: parsed.errors.map((e) => ({ ...e, function: null })) };
  }
  const { document } = parsed;
  const problems = new Map<string, Problem>();
  const collect = (invalid: Record<string, Issue[]>): void => {
    for (const [name, issues] of Object.entries(invalid)) {
      for (const issue of issues) problems.set(JSON.stringify([name, issue]), { ...issue, function: name });
    }
  };
  const checkedAgainst: string[] = [];
  const notChecked: string[] = [];
  for (const hash of new Set(document.wasm_hashes)) {
    const found = await specs(hash);
    if (!found) {
      notChecked.push(hash);
      continue;
    }
    checkedAgainst.push(hash);
    if (found.spec) collect(validateDescriptor(document, found.spec).invalid);
    else problems.set(hash, { code: "spec_missing", message: `The Wasm ${hash} has no readable interface.`, path: [], function: null });
  }
  if (checkedAgainst.length === 0) collect(validateStructure(document).invalid);
  return { file, ok: problems.size === 0, checkedAgainst, notChecked, problems: [...problems.values()] };
}

const escapeProperty = (text: string): string =>
  clean(text).replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A").replace(/:/g, "%3A").replace(/,/g, "%2C");

const escapeData = (text: string): string =>
  clean(text).replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");

/** Formats one problem as a GitHub Actions workflow error annotation beside its file. */
export function githubAnnotation(file: string, problem: Problem): string {
  const where = [...(problem.function === null ? [] : [problem.function]), ...problem.path].join(" > ");
  const message = `${where === "" ? "" : `${where}: `}${problem.message}`;
  const filePart = hasSecretKey([file]) || file.startsWith("<") || file.includes("(not shown") ? "" : `file=${escapeProperty(file)},`;
  return `::error ${filePart}title=Readback label check::${escapeData(message)}`;
}

export async function check(
  paths: string[], options: NetworkOptions & { wasm?: string; offline?: boolean; json?: boolean; annotations?: boolean },
): Promise<number> {
  if (paths.length === 0) throw new UsageError("Give one file or folder, or more.");
  const files = jsonFiles(paths);
  if (files.length === 0) throw new UsageError("There are no .json files to check.");

  let specs: SpecSource;
  let given: string | null = null;
  if (options.wasm !== undefined) {
    const wasm = readBytes(options.wasm, "the value of --wasm");
    given = wasmHash(wasm);
    specs = async (hash) => (hash === given ? { spec: specFromWasm(wasm) } : null);
  } else if (options.offline) {
    specs = async () => null;
  } else {
    const network = chooseNetwork(options);
    let verified: Promise<void> | undefined;
    specs = async (hash) => {
      verified ??= verifyNetwork(network, options);
      await verified;
      const wasm = await fetchWasm(network, hash);
      return wasm && { spec: specFromWasm(wasm) };
    };
  }

  const reports: FileReport[] = [];
  for (const [index, file] of files.entries()) {
    const report = hasSecretKey([file])
      ? secretReport(hiddenPath(`file ${index + 1}`), "The file name looks like it contains a secret key. Remove it and never store a secret key in a label file.")
      : await checkText(file, readText(file), specs);
    if (given !== null && report.checkedAgainst.length === 0 && report.problems.every((p) => p.function !== null)) {
      report.ok = false;
      report.problems.push({ code: "wasm_not_listed", message: `The file does not list the given Wasm, ${given}.`, path: ["wasm_hashes"], function: null });
    }
    reports.push(report);
  }

  const failed = reports.filter((r) => !r.ok).length;
  if (options.json) {
    out(JSON.stringify({ ok: failed === 0, files: reports }, null, 2).replace(/[^\x20-\x7e\n]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`));
    return failed === 0 ? 0 : 1;
  }
  for (const report of reports) {
    out(clean(`${report.ok ? "OK    " : "FAILED"}  ${report.file}`));
    for (const problem of report.problems) {
      const where = [...(problem.function === null ? [] : [problem.function]), ...problem.path].join(" > ");
      out(clean(`        ${where === "" ? "" : `${where}: `}${problem.message}`));
      if (options.annotations) out(githubAnnotation(report.file, problem));
    }
    if (report.ok && report.notChecked.length > 0) {
      out(`        Not compared with a contract interface: ${report.notChecked.join(", ")}`);
    }
  }
  out("", `${reports.length - failed} of ${reports.length} correct.`);
  if (failed === 0) note("A correct file fits the contract interface. It can still be wrong about what the contract does.");
  return failed === 0 ? 0 : 1;
}
