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
export interface FunctionCoverage {
  labelled: number;
  total: number;
  unlabelled: string[];
}

export interface FileReport {
  file: string;
  ok: boolean;
  /** The Wasm hashes whose interface was compared with this file. */
  checkedAgainst: string[];
  /** The Wasm hashes in this file whose interface was not available. */
  notChecked: string[];
  /** Function label coverage when a contract interface was available, or null otherwise. */
  coverage: FunctionCoverage | null;
  problems: Problem[];
}

interface FoundSpec { spec: xdr.ScSpecEntry[] | null }
type SpecSource = (hash: string) => Promise<FoundSpec | null>;

const secretReport = (file: string, message: string): FileReport => ({
  file,
  ok: false,
  checkedAgainst: [],
  notChecked: [],
  coverage: null,
  problems: [{ code: "secret_key", message, path: [], function: null }],
});

function computeCoverage(spec: xdr.ScSpecEntry[], describedFunctions: Record<string, unknown>): FunctionCoverage {
  const names = [...new Set(
    spec
      .flatMap((entry) => (entry.type === "scSpecEntryFunctionV0" ? [entry.functionV0.name.toJson()] : []))
      .filter((name) => !name.startsWith("__")),
  )].sort();
  const unlabelled = names.filter((name) => !Object.hasOwn(describedFunctions, name));
  return { labelled: names.length - unlabelled.length, total: names.length, unlabelled };
}

/** `given` is the interface of the Wasm file from the user. It is used when the label file does not list that Wasm yet. */
export async function checkText(file: string, text: string, specs: SpecSource, given?: FoundSpec): Promise<FileReport> {
  if (hasSecretKey([file])) {
    return secretReport(hiddenPath("a file"), "The file name looks like it contains a secret key. Remove it and never store a secret key in a label file.");
  }
  if (hasSecretKey([text])) {
    return secretReport(file, "This file contains text that looks like a secret key. Remove it and never store a secret key in a label file.");
  }
  const parsed = parseDescriptor(text);
  if (!parsed.ok) {
    return { file, ok: false, checkedAgainst: [], notChecked: [], coverage: null, problems: parsed.errors.map((e) => ({ ...e, function: null })) };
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
  let coverageSpec: xdr.ScSpecEntry[] | null = null;
  for (const hash of new Set(document.wasm_hashes)) {
    const found = await specs(hash);
    if (!found) {
      notChecked.push(hash);
      continue;
    }
    checkedAgainst.push(hash);
    if (found.spec) {
      coverageSpec ??= found.spec;
      collect(validateDescriptor(document, found.spec).invalid);
    } else {
      problems.set(hash, { code: "spec_missing", message: `The Wasm ${hash} has no readable interface.`, path: [], function: null });
    }
  }
  if (checkedAgainst.length === 0) {
    // A changed contract has a new hash, so the names must be compared before the new hash is in the file.
    if (given?.spec) coverageSpec ??= given.spec;
    collect((given?.spec ? validateDescriptor(document, given.spec) : validateStructure(document)).invalid);
  }
  const coverage = coverageSpec ? computeCoverage(coverageSpec, document.functions) : null;
  return { file, ok: problems.size === 0, checkedAgainst, notChecked, coverage, problems: [...problems.values()] };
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
  let givenSpec: FoundSpec | undefined;
  if (options.wasm !== undefined) {
    const wasm = readBytes(options.wasm, "the value of --wasm");
    given = wasmHash(wasm);
    const found = { spec: specFromWasm(wasm) };
    givenSpec = found;
    specs = async (hash) => (hash === given ? found : null);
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
      : await checkText(file, readText(file), specs, givenSpec);
    if (given !== null && report.checkedAgainst.length === 0 && report.problems.every((p) => p.function !== null)) {
      report.ok = false;
      report.problems.push({ code: "wasm_not_listed", message: `The file does not list the given Wasm, ${given}. Each change of the code gives a new hash. If the labels are still correct, add this hash to wasm_hashes.`, path: ["wasm_hashes"], function: null });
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
    if (report.coverage !== null) {
      out(`        ${report.coverage.labelled} of ${report.coverage.total} functions have labels.`);
      if (report.coverage.unlabelled.length > 0) {
        out(clean(`        Functions without a label: ${report.coverage.unlabelled.join(", ")}`));
      }
    } else if (report.ok) {
      out("        Functions with labels: not known without a contract interface.");
    }
    if (report.ok && report.notChecked.length > 0) {
      out(`        Not compared with a contract interface: ${report.notChecked.join(", ")}`);
    }
  }
  out("", `${reports.length - failed} of ${reports.length} correct.`);
  if (failed === 0) note("A correct file fits the contract interface. It can still be wrong about what the contract does.");
  return failed === 0 ? 0 : 1;
}
