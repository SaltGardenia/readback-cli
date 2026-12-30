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

export function chooseNetwork(options: NetworkOptions): Network {
  const name = options.network ?? "public";
  const network = Object.hasOwn(NETWORKS, name) ? NETWORKS[name] : undefined;
  if (!network) throw new UsageError(`Unknown network "${name}". Use public or testnet.`);
  const rpcUrl = options["rpc-url"] ?? network.rpcUrl;
  if (!/^https?:$/.test(URL.canParse(rpcUrl) ? new URL(rpcUrl).protocol : "")) {
    throw new UsageError("--rpc-url must be an http or https address.");
  }
  return { ...network, rpcUrl };
}
