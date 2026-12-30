import {
  type AuthEntryView, type AuthNodeView, en, type InvocationView, type Line, parseDescriptor, type PhrasePack,
  readAuthPreimage, ReadbackError, type ReadContext, readTransaction, type Resolver, toSentence, type TransactionView,
} from "stellar-readback";
import { createRpcResolver, findTransaction } from "stellar-readback/rpc";
import { callCautions } from "./cautions.ts";
import { jsonFiles, readText } from "./files.ts";
import { chooseNetwork, type Network, type NetworkOptions, verifyNetwork } from "./network.ts";
import { readPack } from "./phrase-pack.ts";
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
      token: async (id) => {
        await ensureNetwork();
        return resolver.token(id);
      },
    },
  };
}

class Printer {
  private readonly pack: PhrasePack;
  private readonly reviews: ReadonlyMap<string, Review>;
  private readonly hashes: ReadonlyMap<string, string>;

  constructor(pack: PhrasePack, reviews: ReadonlyMap<string, Review>, hashes: ReadonlyMap<string, string>) {
    this.pack = pack;
    this.reviews = reviews;
    this.hashes = hashes;
  }

  private rows(lines: Line[], indent: string, translate: boolean): void {
    const label = (l: Line): string => clean((translate && Object.hasOwn(this.pack.labels, l.label) ? this.pack.labels[l.label] : undefined) ?? l.label);
    const width = Math.max(0, ...lines.map((l) => label(l).length));
    for (const line of lines) {
      const noteText = line.unverified
        ? `  (unverified: the token contract gives this name and scale${line.tokenContract === undefined ? "" : `; token contract ${clean(line.tokenContract)}`})`
        : line.tokenFailed
          ? "  (token scale could not be read from the network)"
          : "";
      out(`${indent}${label(line).padEnd(width)}  ${clean(line.value)}${noteText}`);
    }
  }

  call(view: InvocationView, indent: string, operationSource?: string): void {
    out(`${indent}${clean(toSentence(view, this.pack))}`);
    const inner = `${indent}  `;
    this.rows([
      { label: "Contract", value: view.contract },
      ...(view.assetLabel === undefined ? [] : [{ label: "Asset", value: view.assetLabel }]),
      { label: "Function", value: view.functionName },
      ...(view.described ? view.fields.map((f) => ({ ...f, label: (Object.hasOwn(this.pack.labels, f.label) ? this.pack.labels[f.label] : undefined) ?? f.label })) : []),
    ], inner, false);
    if (view.described) {
      const source = findLabelSource(view.contract, this.hashes.get(view.contract), this.reviews);
      if (source.kind === "listed") {
        out(clean(`${inner}Labels: ${source.name}.${source.status === "draft" ? " Draft: no person has reviewed them." : ""}`));
      } else if (source.kind === "same_code") {
        out(clean(`${inner}CAUTION: These labels were written for another contract with the same code.${source.status === "draft" ? " Draft: no person has reviewed them." : ""}`));
      }
      for (const caution of callCautions(view, operationSource)) {
        switch (caution.kind) {
          case "payer":
            out(clean(`${inner}CAUTION: This call approves spending from ${caution.payer}, not the transaction account ${caution.source}.`));
            break;
          case "omitted_parameters":
            out(`${inner}+${caution.count} more in the raw call`);
            break;
          case "unshown_members":
            out(`${inner}CAUTION: ${caution.count} struct or tuple ${caution.count === 1 ? "member has" : "members have"} no label. Read ${caution.count === 1 ? "it" : "them"} in the raw call.`);
            break;
          case "unshown_items":
            out(`${inner}CAUTION: ${caution.count} list ${caution.count === 1 ? "item has" : "items have"} no label. Read ${caution.count === 1 ? "it" : "them"} in the raw call.`);
            break;
          case "extreme_value":
            break;
        }
      }
    }
    out(`${inner}Raw call`);
    this.rows(view.raw, `${inner}  `, false);
  }

  node(node: AuthNodeView, indent: string): void {
    if ("kind" in node.invocation) {
      out(`${indent}Create a contract. Readback does not explain this.`);
      this.rows(node.invocation.raw, `${indent}  `, false);
    } else {
      this.call(node.invocation, indent);
    }
    for (const child of node.children) this.node(child, `${indent}    `);
  }

  entry(entry: AuthEntryView, indent: string): void {
    out(`${indent}Permission from ${clean(entry.authorizer ?? "an account that this data does not name")}`);
    if (entry.expirationLedger !== null) out(`${indent}  Expires at ledger ${entry.expirationLedger}`);
    if (entry.addressNotSigned) out(`${indent}  The signature does not cover the account address (old type of permission).`);
    this.node(entry.root, `${indent}  `);
  }

  transaction(view: TransactionView): void {
    out(`From ${clean(view.source)}`);
    if (view.feeSource !== undefined) out(`Fee paid by ${clean(view.feeSource)}`);
    for (const op of view.operations) {
      out("", `Operation ${op.index + 1}: ${op.type}${op.source === null ? "" : ` from ${clean(op.source)}`}`);
      if (op.invocation) this.call(op.invocation, "  ", op.source ?? view.source);
      if (op.note !== undefined) out(`  ${op.note}`);
      if (op.raw) this.rows(op.raw, "    ", false);
      for (const entry of op.auth) {
        out("");
        this.entry(entry, "  ");
      }
    }
    out("", "Labels are statements by their authors. They do not show if a contract is honest.");
  }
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
  const pack = options.locale === undefined ? en : readPack(options.locale);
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

  if (failed) {
    const message = "This transaction FAILED. It did not do what is shown here. The network charged only the fee.";
    if (options.json) note(message);
    else out(message, "");
  }
  if (options.json) out(JSON.stringify(view ?? entry, null, 2));
  else if (view) new Printer(pack, reviews, hashes).transaction(view);
  else if (entry) new Printer(pack, reviews, hashes).entry(entry, "");

  if (rpcFailure !== undefined) {
    const message = rpcFailure instanceof ReadbackError
      ? rpcFailure.message
      : `Network error: ${rpcFailure instanceof Error ? rpcFailure.message : String(rpcFailure)}`;
    note(clean(message));
    return 2;
  }
  return 0;
}
