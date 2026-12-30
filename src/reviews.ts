import { statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { jsonFiles, readText } from "./files.ts";

/** The part of a review file that the CLI uses. `readback-labels/schema/review.schema.json` has all keys. */
export interface Review {
  wasm_hash: string;
  name: string;
  contracts: string[];
  status: "draft" | "reviewed";
  source?: { url: string | null };
}

/** What the output can say about the source of the labels of one call. */
export type LabelSource =
  /** The contract ID is in the review. The output can name the project. */
  | { kind: "listed"; name: string; status: Review["status"] }
  /** The same code in a different contract. Never exposes the project name. */
  | { kind: "same_code"; status: Review["status"] }
  /** There is no review file for this code. */
  | { kind: "no_review" };

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

function parseReview(text: string): Review | null {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isRecord(value)) return null;
  const { wasm_hash: hash, name, contracts, status, source } = value;
  if (typeof hash !== "string" || !/^[0-9a-f]{64}$/.test(hash)) return null;
  if (typeof name !== "string" || name.trim() === "") return null;
  if (!Array.isArray(contracts) || !contracts.every((c) => typeof c === "string")) return null;
  if (status !== "draft" && status !== "reviewed") return null;
  const review: Review = { wasm_hash: hash, name, contracts, status };
  if (isRecord(source) && (typeof source["url"] === "string" || source["url"] === null)) {
    review.source = { url: source["url"] };
  }
  return review;
}

function siblingReviewsDir(descriptorsFolder: string | undefined): string | undefined {
  if (descriptorsFolder === undefined) return undefined;
  const candidate = join(dirname(resolve(descriptorsFolder)), "reviews");
  try {
    return statSync(candidate, { throwIfNoEntry: false })?.isDirectory() ? candidate : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Loads review files from `--reviews` when given, or auto-discovers a sibling `reviews/` folder
 * next to `--descriptors`. Keyed by Wasm hash.
 */
export function readReviews(reviewsFolder?: string, descriptorsFolder?: string): ReadonlyMap<string, Review> {
  const folder = reviewsFolder ?? siblingReviewsDir(descriptorsFolder);
  if (folder === undefined) return new Map();
  const found = new Map<string, Review>();
  const files = jsonFiles([folder], () => "the value of --reviews");
  for (const file of files) {
    const review = parseReview(readText(file));
    if (review && !found.has(review.wasm_hash)) found.set(review.wasm_hash, review);
  }
  return found;
}

/** Decides what the CLI may say about the label source of a described call. */
export function findLabelSource(
  contractId: string, wasmHash: string | undefined, reviews: ReadonlyMap<string, Review>,
): LabelSource {
  if (wasmHash === undefined) return { kind: "no_review" };
  const review = reviews.get(wasmHash);
  if (!review) return { kind: "no_review" };
  if (review.contracts.includes(contractId)) return { kind: "listed", name: review.name, status: review.status };
  return { kind: "same_code", status: review.status };
}
