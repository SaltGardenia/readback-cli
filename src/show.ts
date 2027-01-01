import {
  type AuthEntryView, type AuthNodeView, type DelegateView, type InvocationView, type Line, type OperationView,
  parseDescriptor, type PhrasePack, readAuthPreimage, ReadbackError, type ReadContext, readTransaction, type Resolver, toSentence,
  type TransactionView,
} from "stellar-readback";
import { createRpcResolver, fetchLatestLedger, findTransaction } from "stellar-readback/rpc";
import { callCautions, findLedgerFact, isEndLedgerLine } from "./cautions.ts";
import { jsonFiles, readText } from "./files.ts";
import { messagesFor, type ShowMessages } from "./messages.ts";
import { chooseNetwork, type Network, type NetworkOptions, verifyNetwork } from "./network.ts";
import { defaultPack, readPack } from "./phrase-pack.ts";
import { formatConditions } from "./print/conditions.ts";
import { formatOperation } from "./print/operations.ts";
import { findLabelSource, readReviews, type Review } from "./reviews.ts";
import { clean, note, out, UsageError } from "./text.ts";

function loadDescriptors(folder: string | undefined): Map<string, string> {
  const found = new Map<string, string>();
  for (const file of folder === undefined ? [] : jsonFiles([folder], () => "the value of --descriptors")) {
    const text = readText(file);
    const parsed = parseDescriptor(text);
    if (!parsed.ok) {
      note(clean(`Not used, because it has errors: ${file}`));
      continue;
    }
    for (const hash of parsed.document.wasm_hashes) {
      if (found.has(hash)) note(clean(`Not used for ${hash}, because an earlier file describes it: ${file}`));
      else found.set(hash, text);
    }
  }
  return found;
}

/**
 * Wraps the resolver to verify `--rpc-url` network once on first RPC use (CLI-11),
 * record Wasm hashes for review lookups (CLI-10), and capture the first RPC error
 * so `show` can still print the raw call alongside the network error (CLI-5).
 */
function watch(
  resolver: Resolver, network: Network, options: NetworkOptions,
): { resolver: Resolver; hashes: Map<string, string>; error: () => unknown } {
  let first: unknown;
  let verified: Promise<void> | undefined;
  const hashes = new Map<string, string>();
  const ensureNetwork = (): Promise<void> => {
    verified ??= verifyNetwork(network, options);
    return verified;
  };
  const batchContracts = resolver.contracts;
  return {
    hashes,
    error: () => first,
    resolver: {
      contract: async (id) => {
        try {
          await ensureNetwork();
          const info = await resolver.contract(id);
          if (info.kind === "wasm") hashes.set(id, info.wasmHash);
          return info;
        } catch (error: unknown) {
          first ??= error;
          throw error;
        }
      },
      ...(batchContracts === undefined ? {} : {
        contracts: async (ids: string[]) => {
          try {
            await ensureNetwork();
            const map = await batchContracts(ids);
            for (const [id, info] of map) {
              if (info.kind === "wasm") hashes.set(id, info.wasmHash);
            }
            return map;
          } catch (error: unknown) {
            first ??= error;
            throw error;
          }
        },
      }),
      token: async (id) => {
        await ensureNetwork();
        return resolver.token(id);
      },
    },
  };
}

class Printer {
  private readonly pack: PhrasePack;
  private readonly msg: ShowMessages;
  private readonly reviews: ReadonlyMap<string, Review>;
  private readonly hashes: ReadonlyMap<string, string>;

  /** Null for a transaction that already ran: its times and end ledgers are always historical. */
  private readonly now: number | null;
  private readonly latestLedger: number | null;

  constructor(
    pack: PhrasePack, reviews: ReadonlyMap<string, Review>, hashes: ReadonlyMap<string, string>,
    now: number | null, latestLedger: number | null,
  ) {
    this.now = now;
    this.latestLedger = latestLedger;
    this.pack = pack;
    this.msg = messagesFor(pack.locale);
    this.reviews = reviews;
    this.hashes = hashes;
  }

  /** A label in the language of the phrase pack. */
  private label(label: string): string {
    return (Object.hasOwn(this.pack.labels, label) ? this.pack.labels[label] : undefined) ?? label;
  }

  private rows(lines: Line[], indent: string, translate: boolean): void {
    const label = (l: Line): string => clean(translate ? this.label(l.label) : l.label);
    const width = Math.max(0, ...lines.map((l) => label(l).length));
    for (const line of lines) {
      const noteText = line.unverified
        ? this.msg.unverified(line.tokenContract === undefined ? undefined : clean(line.tokenContract))
        : line.tokenFailed
          ? this.msg.tokenFailed
          : "";
      out(`${indent}${label(line).padEnd(width)}  ${clean(line.value)}${noteText}`);
    }
  }

  call(view: InvocationView, indent: string, operationSource?: string): void {
    out(`${indent}${clean(toSentence(view, this.pack))}`);
    const inner = `${indent}  `;
    this.rows([
      { label: this.msg.contract, value: view.contract },
      ...(view.assetLabel === undefined ? [] : [{ label: this.msg.asset, value: view.assetLabel }]),
      { label: this.msg.function, value: view.functionName },
      ...(view.described ? view.fields.map((f) => ({ ...f, label: this.label(f.label) })) : []),
    ], inner, false);
    if (view.described) {
      const source = findLabelSource(view.contract, this.hashes.get(view.contract), this.reviews);
      if (source.kind === "listed") {
        out(clean(`${inner}${this.msg.labelsListed(source.name, source.status === "draft")}`));
      } else if (source.kind === "same_code") {
        out(clean(`${inner}${this.msg.labelsSameCode(source.status === "draft")}`));
      }
      for (const caution of callCautions(view, operationSource, this.now, this.latestLedger)) {
        switch (caution.kind) {
          case "payer":
            out(clean(`${inner}${this.msg.differentPayer(caution.payer, caution.source)}`));
            break;
          case "omitted_parameters":
            out(`${inner}${this.msg.omitted(caution.count)}`);
            break;
          case "unshown_members":
            out(`${inner}${this.msg.unshownMembers(caution.count)}`);
            break;
          case "unshown_items":
            out(`${inner}${this.msg.unshownItems(caution.count)}`);
            break;
          case "extreme_value":
            out(clean(`${inner}${this.msg.extreme[caution.fact](this.label(caution.label))}`));
            break;
          case "end_ledger": {
            const label = this.label(caution.label);
            const text = caution.fact.kind === "past"
              ? this.msg.ledgerFieldPast(label)
              : this.msg.ledgerFieldApprox(label, caution.fact.seconds);
            out(clean(`${inner}${text}`));
            break;
          }
        }
      }
    }
    out(`${inner}${this.msg.rawCall}`);
    this.rows(view.raw, `${inner}  `, false);
  }

  node(node: AuthNodeView, indent: string): void {
    if ("kind" in node.invocation) {
      out(`${indent}${this.msg.creation}`);
      this.rows(node.invocation.raw, `${indent}  `, false);
    } else {
      this.call(node.invocation, indent);
    }
    for (const child of node.children) this.node(child, `${indent}    `);
  }

  private delegates(list: DelegateView[], indent: string): void {
    for (const item of list) {
      out(`${indent}- ${clean(item.address)}`);
      if (item.delegates.length > 0) this.delegates(item.delegates, `${indent}  `);
    }
  }

  entry(entry: AuthEntryView, indent: string): void {
    out(`${indent}${this.msg.permissionFrom(entry.authorizer === null ? null : clean(entry.authorizer))}`);
    if (entry.delegates && entry.delegates.length > 0) {
      out(`${indent}  ${this.msg.delegatesLabel}`);
      this.delegates(entry.delegates, `${indent}    `);
    }
    if (entry.expirationLedger !== null) {
      const fact = findLedgerFact(entry.expirationLedger, this.latestLedger);
      const suffix = fact === null
        ? ""
        : ` (${fact.kind === "past" ? this.msg.ledgerPast : this.msg.ledgerApprox(fact.seconds)})`;
      out(`${indent}  ${this.msg.expires(entry.expirationLedger)}${suffix}`);
    }
    if (entry.addressNotSigned) out(`${indent}  ${this.msg.addressNotSigned}`);
    this.node(entry.root, `${indent}  `);
  }

  private noteForUnexplained({ type, note, unexplainedReason }: OperationView): string {
    if (type === "invokeHostFunction") {
      return note?.includes("uploads") ? this.msg.uploadContract : this.msg.createContract;
    }
    return unexplainedReason === "unknown_value" ? this.msg.unknownValue : this.msg.notAContractCall;
  }

  transaction(view: TransactionView): void {
    out(this.msg.from(clean(view.source)));
    const conditions = formatConditions(view.conditions, this.msg, this.now);
    this.rows([...conditions.fee, ...conditions.memo, ...conditions.time, ...conditions.other], "  ", false);
    for (const op of view.operations) {
      out("", this.msg.operation(op.index + 1, op.type, op.source === null ? null : clean(op.source)));
      const text = op.explanation ? formatOperation(op.explanation, this.msg) : null;
      if (op.invocation) {
        this.call(op.invocation, "  ", op.source ?? view.source);
      } else if (text) {
        out(`  ${clean(text.sentence)}`);
        this.rows(text.lines, "    ", false);
        if (text.caution !== undefined) out(`    ${clean(text.caution)}`);
        if (op.raw) {
          out(`    ${this.msg.rawCall}`);
          this.rows(op.raw, "      ", false);
        }
      } else {
        if (op.note !== undefined || op.explanation) out(`  ${this.noteForUnexplained(op)}`);
        if (op.raw) this.rows(op.raw, "    ", false);
      }
      for (const entry of op.auth) {
        out("");
        this.entry(entry, "  ");
      }
    }
    out("", this.msg.labelsAreStatements);
  }
}

function nodeHasEndLedger(node: AuthNodeView): boolean {
  if (!("kind" in node.invocation) && node.invocation.described && node.invocation.fields.some(isEndLedgerLine)) {
    return true;
  }
  return node.children.some(nodeHasEndLedger);
}

function hasEndLedger(view: TransactionView | null, entry: AuthEntryView | null): boolean {
  if (entry) return entry.expirationLedger !== null || nodeHasEndLedger(entry.root);
  if (!view) return false;
  return view.operations.some((op) =>
    (op.invocation?.described && op.invocation.fields.some(isEndLedgerLine))
    || op.auth.some((item) => item.expirationLedger !== null || nodeHasEndLedger(item.root)),
  );
}

export async function show(
  input: string,
  options: NetworkOptions & { descriptors?: string; reviews?: string; locale?: string; json?: boolean; hash?: boolean },
): Promise<number> {
  const text = input.trim();
  // A raw private key can have the same form as a hash. Thus nothing is sent before the person says that it is a hash.
  const isHash = /^[0-9a-f]{64}$/i.test(text);
  if (isHash && !options.hash) {
    throw new UsageError("This can be a transaction hash or a private key, because both can look the same. Nothing was sent. "
      + "If it is a transaction hash, add --hash. If it is a private key, never send it, and clear it from the history of this terminal.");
  }
  if (options.hash && !isHash) throw new UsageError("--hash needs a transaction hash: 64 characters, 0 to 9 and a to f.");
  const network = chooseNetwork(options);
  const pack = options.locale === undefined ? defaultPack() : readPack(options.locale);
  const msg = messagesFor(pack.locale);
  const descriptors = loadDescriptors(options.descriptors);
  const reviews = readReviews(options.reviews, options.descriptors);

  let envelope = text;
  let asOfLedger: number | undefined;
  let failed = false;
  if (isHash) {
    await verifyNetwork(network, options);
    const found = await findTransaction(network, text);
    if (found.status === "not_found") throw new UsageError("The RPC server does not have this transaction. It keeps only some days of history.");
    envelope = found.envelopeXdr;
    asOfLedger = found.ledger;
    failed = !found.successful;
  }
  const { resolver, hashes, error } = watch(
    createRpcResolver({ ...network, ...(asOfLedger === undefined ? {} : { asOfLedger }) }),
    network,
    options,
  );
  const ctx: ReadContext = {
    networkPassphrase: network.networkPassphrase,
    resolver,
    descriptors: { find: async (hash) => descriptors.get(hash) ?? null },
  };

  let view: TransactionView | null = null;
  let entry: AuthEntryView | null = null;
  try {
    view = await readTransaction(envelope, ctx);
  } catch (problem) {
    if (!(problem instanceof ReadbackError) || problem.code !== "bad_xdr") throw problem;
    try {
      entry = await readAuthPreimage(envelope, ctx);
    } catch (second) {
      throw second instanceof ReadbackError && second.code !== "bad_xdr" ? second : problem;
    }
  }

  const rpcFailure = error();
  if (rpcFailure instanceof UsageError) throw rpcFailure;

  const latestLedger = !isHash && rpcFailure === undefined && hasEndLedger(view, entry)
    ? await fetchLatestLedger(network).catch(() => null)
    : null;

  if (failed) {
    if (options.json) note(msg.failed);
    else out(msg.failed, "");
  }
  const printer = new Printer(pack, reviews, hashes, isHash ? null : Date.now(), latestLedger);
  if (options.json) {
    const labels: Record<string, { name: string | null; status: "draft" | "reviewed" | null; source: string | null }> = {};
    for (const hash of new Set(hashes.values())) {
      const review = reviews.get(hash);
      if (review) {
        labels[hash] = { name: review.name, status: review.status, source: review.source?.url ?? null };
      } else if (descriptors.has(hash)) {
        labels[hash] = { name: null, status: null, source: null };
      }
    }
    const payload = {
      ...(view ?? entry),
      labels,
      ...(isHash && asOfLedger !== undefined ? { ledger: asOfLedger, successful: !failed } : {}),
    };
    out(JSON.stringify(payload, null, 2));
  } else if (view) printer.transaction(view);
  else if (entry) printer.entry(entry, "");

  if (rpcFailure !== undefined) {
    const message = rpcFailure instanceof ReadbackError
      ? rpcFailure.message
      : `Network error: ${rpcFailure instanceof Error ? rpcFailure.message : String(rpcFailure)}`;
    note(clean(message));
    return 2;
  }
  return 0;
}
