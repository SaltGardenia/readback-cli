import { fetchNetworkPassphrase } from "stellar-readback/rpc";
import { UsageError } from "./text.ts";

export interface Network {
  networkPassphrase: string;
  rpcUrl: string;
}

const NETWORKS: Record<string, Network> = {
  public: {
    networkPassphrase: "Public Global Stellar Network ; September 2015",
    rpcUrl: "https://mainnet.sorobanrpc.com",
  },
  testnet: {
    networkPassphrase: "Test SDF Network ; September 2015",
    rpcUrl: "https://soroban-testnet.stellar.org",
  },
};

export interface NetworkOptions {
  network?: string | undefined;
  "rpc-url"?: string | undefined;
}

function networkLabel(passphrase: string): string {
  if (passphrase === NETWORKS["public"]?.networkPassphrase) return `public (mainnet: "${passphrase}")`;
  if (passphrase === NETWORKS["testnet"]?.networkPassphrase) return `testnet ("${passphrase}")`;
  return `"${passphrase}"`;
}

export function chooseNetwork(options: NetworkOptions): Network {
  const name = options.network ?? "public";
  const network = Object.hasOwn(NETWORKS, name) ? NETWORKS[name] : undefined;
  if (!network) throw new UsageError("--network must be public or testnet.");
  const rpcUrl = options["rpc-url"] ?? network.rpcUrl;
  if (!/^https?:$/.test(URL.canParse(rpcUrl) ? new URL(rpcUrl).protocol : "")) {
    throw new UsageError("--rpc-url must be an http or https address.");
  }
  return { ...network, rpcUrl };
}

/**
 * When `--rpc-url` is explicitly provided, asks the server for its network once and stops with
 * `UsageError` if it serves a different network than the one selected.
 */
export async function verifyNetwork(network: Network, options: NetworkOptions): Promise<void> {
  if (options["rpc-url"] === undefined) return;
  const actual = await fetchNetworkPassphrase(network);
  if (actual !== network.networkPassphrase) {
    throw new UsageError(
      `The RPC server is for ${networkLabel(actual)}, not ${networkLabel(network.networkPassphrase)}. `
      + "Use --network or a different --rpc-url.",
    );
  }
}
