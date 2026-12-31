import type { AccountRef, AssetView, Line } from "stellar-readback";

export interface OperationText {
  sentence: string;
  /** The accounts, the asset with its issuer, and the amount. An address is always complete. */
  lines: Line[];
  /** For an operation that can give away the account, or that has no practical limit. */
  caution?: string;
}

export const assetText = (asset: AssetView): string => (asset.kind === "native" ? "XLM" : `${asset.code}:${asset.issuer}`);
export const accountText = (ref: AccountRef): string => (ref.address === ref.account ? ref.address : `${ref.address} (${ref.account})`);
