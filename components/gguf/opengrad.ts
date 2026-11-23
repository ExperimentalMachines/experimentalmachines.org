// Numbers the a100-quantization post needs that lib/gguf.ts and lib/gguf-bf16.ts don't carry. Those two are
// generated (scripts/build-gguf*-data.mjs) and would drop a hand edit, so these are copied here by hand from
// github.com/arjhinety/OpenGrad at tag study-001, each with the file it comes from.

import { ggufBf16Decisions } from "@/lib/gguf-bf16";

// results/quantization/quantization_preservation_v1.json, frozen before any quantized file was scored:
// call F1, precision, recall, clarification and unsupported accuracy must each reach 99% of the reference
// (OpenGrad's original BF16 run on vLLM); the over-call rate may rise by at most 0.01 absolute; parse validity
// must stay at 0.99 or more.
export const gateRule = { positiveShare: 0.99, overCallSlack: 0.01, parseValidMin: 0.99 };

// reports/ERRATA.md, section 3: the prompt split behind recall and over-call, Q6_K's precision margin, and the
// H200 vLLM rerun of the unquantized model against the original reference.
export const gateCounts = {
  // Prompts whose right move is a tool call (recall is computed on these), and the rest (over-call).
  callPrompts: 453,
  nonCallPrompts: 824,
  // Q6_K: 357 correct calls among 490 predicted; the precision floor needs 356.96.
  q6CorrectCalls: 357,
  q6PredictedCalls: 490,
  q6CorrectNeeded: 356.96,
  // Recall: the original reference made 351 of the 453 needed calls, the rerun 346.
  referenceRecalled: 351,
  rerunRecalled: 346,
};

// reports/QUANTIZATION_PTQ_EVALUATION.md, Selection: the stricter release bar no file met.
export const releaseBar = { decisionAgreement: 0.99 };

// reports/QUANTIZATION_PTQ_EVALUATION.md, Reproduction: how every file answered the test prompts.
export const decoding = { replyCap: 512 };

// Each changed decision against the llama.cpp BF16 GGUF, by what the change did. fixed: the BF16 GGUF was wrong
// and the file right; broke: the BF16 GGUF right and the file wrong; lateral: both wrong, differently.
// Formats: reports/QUANTIZATION_PTQ_EVALUATION.md, "Quantization attribution" table. The move to vLLM on an H200 comes from
// lib/gguf-bf16.ts, whose vllmCorrect / llamacppCorrect / bothWrong are the same three kinds.
export type Split = { fixed: number; broke: number; lateral: number };
export const flipSplit: Record<string, Split> = {
  Q2_K: { fixed: 180, broke: 322, lateral: 93 },
  Q3_K_M: { fixed: 95, broke: 152, lateral: 45 },
  IQ3_M: { fixed: 68, broke: 163, lateral: 61 },
  IQ4_XS: { fixed: 53, broke: 64, lateral: 32 },
  Q4_K_S: { fixed: 54, broke: 70, lateral: 31 },
  Q4_K_M: { fixed: 57, broke: 76, lateral: 31 },
  Q5_K_M: { fixed: 23, broke: 32, lateral: 9 },
  Q6_K: { fixed: 10, broke: 7, lateral: 8 },
  Q8_0: { fixed: 5, broke: 8, lateral: 4 },
};
const e = ggufBf16Decisions.flipEffects;
export const engineSplit: Split = { fixed: e.vllmCorrect, broke: e.llamacppCorrect, lateral: e.bothWrong };

// Derived, so the page never retypes them.
const { referenceRecalled, rerunRecalled, callPrompts, q6CorrectNeeded, q6CorrectCalls } = gateCounts;
export const rerunRecallNeeded = Math.ceil(referenceRecalled * gateRule.positiveShare);
export const rerunShortBy = rerunRecallNeeded - rerunRecalled;
export const rerunRecallDrop = (referenceRecalled - rerunRecalled) / callPrompts;
export const recallAllowedDrop = (referenceRecalled / callPrompts) * (1 - gateRule.positiveShare);
export const q6CallsNeeded = Math.ceil(q6CorrectNeeded);
// One fewer correct call and Q6_K fails: the margin is this many examples.
export const q6Margin = q6CorrectCalls - q6CallsNeeded + 1;

const words = ["zero", "one", "two", "three", "four", "five"];
export const inWords = (n: number) => words[n] ?? String(n);

// An exact (Clopper-Pearson) 95% interval for k events in n trials, returned as counts out of n. Bisection on the
// binomial distribution, summed in logs so 1,277 trials don't underflow.
export function countInterval(k: number, n: number): [number, number] {
  const lf = [0];
  for (let i = 1; i <= n; i++) lf[i] = lf[i - 1] + Math.log(i);
  const cdf = (x: number, p: number) => {
    if (x < 0) return 0;
    if (x >= n) return 1;
    const lp = Math.log(p);
    const lq = Math.log1p(-p);
    let s = 0;
    for (let i = 0; i <= x; i++) s += Math.exp(lf[n] - lf[i] - lf[n - i] + i * lp + (n - i) * lq);
    return s;
  };
  const solve = (f: (p: number) => number) => {
    let lo = 1e-12;
    let hi = 1 - 1e-12;
    for (let i = 0; i < 80; i++) {
      const mid = (lo + hi) / 2;
      if (f(mid) > 0) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  };
  // Lower: P(X >= k) = 0.025, which rises with p. Upper: P(X <= k) = 0.025, which falls with p.
  const lower = k === 0 ? 0 : solve((p) => 0.025 - (1 - cdf(k - 1, p)));
  const upper = k === n ? 1 : solve((p) => cdf(k, p) - 0.025);
  return [lower * n, upper * n];
}
