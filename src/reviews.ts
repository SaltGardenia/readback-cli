// Scaffold for CLI-10. Not connected. No behaviour yet.
// Task: https://github.com/stellar-readback/readback-cli/blob/main/ROADMAP.md#m1-correct-and-honest-results
// What belongs here: the review files of `readback-labels`, and what they permit us to say about a call.

/** The part of a review file that the CLI uses. `readback-labels/schema/review.schema.json` has all keys. */
export interface Review {
  wasm_hash: string;
  name: string;
  contracts: string[];
  status: "draft" | "reviewed";
  source: { url: string | null };
}

/** What the output can say about the source of the labels of one call. */
export type LabelSource =
  /** The contract ID is in the review. The output can name the project. */
  | { kind: "listed"; name: string; status: Review["status"] }
  /** The same code in a different contract. The output must not say that this contract belongs to the project. */
  | { kind: "same_code"; name: string; status: Review["status"] }
  /** There is no review file for this code. */
  | { kind: "no_review" };

/**
 * Planned functions. The key of the map is the Wasm hash.
 *
 * Open question: which option gives the folder? A new option, or a folder `reviews` beside the `--descriptors` folder?
 */
export type ReadReviews = (folder: string) => ReadonlyMap<string, Review>;
export type FindLabelSource = (contractId: string, wasmHash: string, reviews: ReadonlyMap<string, Review>) => LabelSource;
