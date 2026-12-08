// What a /reuse table cell says, from one case's summary. One verdict() for the reference
// table and, in release 2, for a pasted run, so the two can never word a result differently.

export type CaseName = "end" | "budget" | "cancel" | "edit";

/** The fields of a case summary the wording depends on (lib/reuse-data.ts ReuseCase). */
export type CaseSummary = {
  case: CaseName;
  n: number;
  kept: number[];
  resetKept: number[];
  sameReply: number;
};

/** The fields of a run the wording depends on (lib/reuse-data.ts ReuseRun). */
export type RunInfo = {
  runtime: string;
  model: string;
  counts: string | null;
};

export const CASE_LABELS: Record<CaseName, string> = {
  end: "normal end",
  budget: "length limit",
  cancel: "user cancelled",
  edit: "history edited",
};

/**
 * Models known to use full attention on every layer. reuse-boundary.v1.json has no
 * architecture field. On full attention llama.cpp keeps exactly the matching token prefix
 * (engine_session.cpp align_cache), so after an edit "kept" is the edit position. A hybrid
 * model returns only to a saved rollback point at or before it, so the claim is not made
 * for LFM2.5 or for any model not listed here.
 */
export const ATTENTION: Record<string, "full attention" | "hybrid"> = {
  "Llama-3.2-1B-Instruct-Q4_0.gguf": "full attention",
  "LFM2.5-1.2B-Instruct-QAD-Q4_0.gguf": "hybrid",
  "LFM2.5-1.2B-Instruct-8da4w-gptq-4k.pte": "hybrid",
};

/** "LFM2.5 1.2B" from "LFM2.5-1.2B-Instruct-QAD-Q4_0.gguf". */
export function shortModel(model: string): string {
  return model.split("-Instruct")[0].replaceAll("-", " ");
}

/** Column header for a run: runtime and model, then what its counts are. */
export function pathLabel(run: RunInfo): { title: string; note: string } {
  const runtime = run.runtime === "executorch" ? "ExecuTorch" : run.runtime;
  // The architecture is named for llama.cpp paths only: on ExecuTorch the re-reads come from
  // the runtime's append-or-reset API, and "hybrid" there would read as the reason.
  const attention = run.runtime === "llama.cpp" ? ATTENTION[run.model] : undefined;
  const note = [attention, run.counts].filter(Boolean).join(", ");
  return { title: `${runtime}, ${shortModel(run.model)}`, note };
}

/** "942", or "930 to 942" when the pairs disagree. Values arrive sorted and distinct. */
export function span(values: number[]): string {
  if (values.length === 0) return "none";
  const lo = values[0];
  const hi = values[values.length - 1];
  return lo === hi ? lo.toLocaleString("en-US") : `${lo.toLocaleString("en-US")} to ${hi.toLocaleString("en-US")}`;
}

/**
 * Whole milliseconds, rounding a half to the even neighbour as Python's round() does, so a
 * median like 3174.5 shows 3,174, the same as the results README.
 */
export function ms(x: number | null): string {
  if (x === null) return "none";
  const floor = Math.floor(x);
  const rest = x - floor;
  const whole = rest > 0.5 ? floor + 1 : rest < 0.5 ? floor : floor % 2 === 0 ? floor : floor + 1;
  return `${whole.toLocaleString("en-US")} ms`;
}

/** True when the edit-position claim is proven for this run (design doc R6). */
export function keepsToTheEdit(run: RunInfo): boolean {
  return run.runtime === "llama.cpp" && run.counts === "runtime positions" && ATTENTION[run.model] === "full attention";
}

/** The cell's headline: "kept", "read all again", "mixed", or the edit wording. */
export function verdict(c: CaseSummary, run: RunInfo): string {
  if (c.n === 0) return "no eligible pairs";
  const zero = c.kept.includes(0);
  const some = c.kept.some((k) => k > 0);
  if (zero && some) return "mixed";
  if (zero) return "read all again";
  if (c.case !== "edit") return "kept";
  const tokens = `${span(c.kept)} tokens`;
  return keepsToTheEdit(run) ? `kept to the edit: ${tokens}` : `kept: ${tokens}`;
}

/** True when every pair of both arms kept nothing, so the replies match by construction. */
export function bothCold(c: CaseSummary): boolean {
  return c.kept.length === 1 && c.kept[0] === 0 && c.resetKept.length === 1 && c.resetKept[0] === 0;
}

/**
 * True when some turn-two replies differed from the reset arm's although every pair of the
 * case arm kept tokens: reuse changed the answer. The page sets this line in ink and bold, as
 * the results README bolds its "0 of 4". Presentation only; the words stay the same.
 */
export function replyDiffers(c: CaseSummary): boolean {
  return c.n > 0 && c.sameReply < c.n && c.kept.length > 0 && c.kept.every((k) => k > 0);
}

/** "same reply as reset: k of n", noted when both arms read from scratch (design doc R5). */
export function sameReplyLine(c: CaseSummary): string {
  const line = `same reply as reset: ${c.sameReply} of ${c.n}`;
  return bothCold(c) ? `${line} (both read from scratch)` : line;
}
