// OpenWeights' latency study, copied from the page it was first published on,
// experimentalmachines.github.io/openweights/latency.html (gh-pages 1f00e53):
// its DATA and PREFILL tables. Medians from one pass per cell on 2026-09-03 and
// 04, 60 to 90 benchmark prompts each. Median prefill rates are from the
// openweights repository's docs/research/benchmark-matrix.md. Time to first
// token is each cell's median engine prefill time (prefill_ms in the reports:
// 301.5 ms for LFM2.5 on ExecuTorch on the 8 Elite, shown as 0.30 s), not a
// first-token timestamp. The POCO's chip, the original's Dimensity 9400, is
// named the Dimensity 9500s, as every other post names it.

const repo = "https://github.com/ExperimentalMachines/openweights";

export const latencyLinks = {
  matrix: `${repo}/blob/main/docs/research/benchmark-matrix.md`,
};

export const latencyChips = [
  { name: "Dimensity 9500s", short: "D9500s" },
  { name: "Snapdragon 8 Gen 3", short: "8 Gen 3" },
  { name: "Snapdragon 8 Elite", short: "8 Elite" },
  { name: "Tensor G5", short: "Tensor G5" },
  { name: "Exynos 2400", short: "Exynos 2400" },
];

// Per chip, in latencyChips order: time to first token in seconds, time per
// output token in ms, and the median prefill rate in tokens per second.
export type LatencyPoint = { ttft: number; tpot: number; prefill: number };

export type LatencyModel = { name: string; llama: LatencyPoint[]; et: LatencyPoint[] };

export const latencyModels: LatencyModel[] = [
  {
    name: "Gemma 3 1B",
    llama: [
      { ttft: 1.27, tpot: 42, prefill: 61 },
      { ttft: 1.02, tpot: 51, prefill: 69 },
      { ttft: 0.8, tpot: 28, prefill: 79 },
      { ttft: 1.35, tpot: 113, prefill: 56 },
      { ttft: 1.68, tpot: 75, prefill: 45 },
    ],
    et: [
      { ttft: 0.43, tpot: 48, prefill: 164 },
      { ttft: 0.37, tpot: 27, prefill: 192 },
      { ttft: 0.4, tpot: 44, prefill: 167 },
      { ttft: 0.48, tpot: 50, prefill: 156 },
      { ttft: 0.45, tpot: 56, prefill: 151 },
    ],
  },
  {
    name: "LFM2.5 1.2B",
    llama: [
      { ttft: 0.81, tpot: 31, prefill: 138 },
      { ttft: 0.73, tpot: 43, prefill: 130 },
      { ttft: 0.59, tpot: 27, prefill: 153 },
      { ttft: 0.83, tpot: 106, prefill: 112 },
      { ttft: 0.97, tpot: 59, prefill: 92 },
    ],
    et: [
      { ttft: 0.3, tpot: 25, prefill: 321 },
      { ttft: 0.44, tpot: 27, prefill: 217 },
      { ttft: 0.3, tpot: 18, prefill: 288 },
      { ttft: 0.32, tpot: 46, prefill: 248 },
      { ttft: 0.42, tpot: 38, prefill: 208 },
    ],
  },
  {
    name: "Qwen3 1.7B",
    llama: [
      { ttft: 1.05, tpot: 57, prefill: 113 },
      { ttft: 0.49, tpot: 74, prefill: 195 },
      { ttft: 0.37, tpot: 40, prefill: 266 },
      { ttft: 1.17, tpot: 184, prefill: 93 },
      { ttft: 0.89, tpot: 97, prefill: 100 },
    ],
    et: [
      { ttft: 0.76, tpot: 64, prefill: 122 },
      { ttft: 0.77, tpot: 41, prefill: 120 },
      { ttft: 0.75, tpot: 41, prefill: 130 },
      { ttft: 0.89, tpot: 94, prefill: 102 },
      { ttft: 0.81, tpot: 67, prefill: 112 },
    ],
  },
  {
    name: "Llama 3.2 3B",
    llama: [
      { ttft: 2.39, tpot: 82, prefill: 39 },
      { ttft: 2.11, tpot: 107, prefill: 43 },
      { ttft: 1.7, tpot: 83, prefill: 48 },
      { ttft: 2.43, tpot: 180, prefill: 37 },
      { ttft: 3.46, tpot: 151, prefill: 25 },
    ],
    et: [
      { ttft: 1.36, tpot: 82, prefill: 87 },
      { ttft: 1.82, tpot: 91, prefill: 66 },
      { ttft: 1.47, tpot: 63, prefill: 80 },
      { ttft: 1.55, tpot: 125, prefill: 71 },
      { ttft: 1.73, tpot: 119, prefill: 64 },
    ],
  },
  {
    name: "SmolLM3 3B",
    llama: [
      { ttft: 1.18, tpot: 79, prefill: 42 },
      { ttft: 1.43, tpot: 101, prefill: 39 },
      { ttft: 1.03, tpot: 79, prefill: 47 },
      { ttft: 1.86, tpot: 239, prefill: 35 },
      { ttft: 1.79, tpot: 132, prefill: 29 },
    ],
    et: [
      { ttft: 12.69, tpot: 91, prefill: 13 },
      { ttft: 10.33, tpot: 85, prefill: 14 },
      { ttft: 7.18, tpot: 67, prefill: 21 },
      { ttft: 15.9, tpot: 108, prefill: 11 },
      { ttft: 12.26, tpot: 121, prefill: 11 },
    ],
  },
];

// Median prompt length in tokens per model and runtime (prompt_tokens in the openweights repository's
// tools/eval/results reports). The prompts are the same text on both runtimes, and each count is the same on
// every chip to within a token (SmolLM3's llama.cpp runs on the D9500s and 8 Gen 3 came to 56). On ExecuTorch,
// Llama 3.2 and SmolLM3 came to more tokens for the same questions; the reports don't record why.
export const latencyPromptTokens: { name: string; llama: number; et: number }[] = [
  { name: "Gemma 3 1B", llama: 68, et: 70 },
  { name: "LFM2.5 1.2B", llama: 94, et: 92 },
  { name: "Qwen3 1.7B", llama: 92, et: 96 },
  { name: "Llama 3.2 3B", llama: 88, et: 118 },
  { name: "SmolLM3 3B", llama: 57, et: 152 },
];

// The one model whose llama.cpp file is 8-bit (Q8_0). Every other llama.cpp file is Q4_K_M, and every ExecuTorch
// file has 4-bit weights.
export const latencyEightBit = "Qwen3 1.7B";

// Every pass rate in the benchmark matrix (latencyLinks.matrix) for the models and chips on this page: prompts
// passed out of 30 per chip, in latencyChips order (the matrix's D9400 column is the Dimensity 9500s). Gemma 3 has
// no BFCL row, having no tool syntax.
export const latencyPassRates: { name: string; test: "GSM8K" | "IFEval" | "BFCL"; llama: number[]; et: number[] }[] = [
  { name: "Gemma 3 1B", test: "GSM8K", llama: [14, 12, 12, 14, 14], et: [0, 0, 2, 0, 1] },
  { name: "LFM2.5 1.2B", test: "GSM8K", llama: [19, 20, 20, 19, 20], et: [13, 15, 12, 14, 11] },
  { name: "Llama 3.2 3B", test: "GSM8K", llama: [26, 27, 27, 26, 26], et: [24, 24, 23, 23, 23] },
  { name: "Qwen3 1.7B", test: "GSM8K", llama: [22, 24, 24, 22, 22], et: [18, 19, 19, 22, 18] },
  { name: "SmolLM3 3B", test: "GSM8K", llama: [24, 25, 25, 24, 24], et: [24, 23, 26, 22, 21] },
  { name: "Gemma 3 1B", test: "IFEval", llama: [12, 12, 11, 14, 13], et: [8, 7, 7, 9, 9] },
  { name: "LFM2.5 1.2B", test: "IFEval", llama: [21, 23, 23, 21, 20], et: [15, 17, 16, 15, 15] },
  { name: "Llama 3.2 3B", test: "IFEval", llama: [15, 19, 19, 15, 17], et: [19, 18, 19, 16, 14] },
  { name: "Qwen3 1.7B", test: "IFEval", llama: [13, 15, 15, 17, 16], et: [10, 13, 11, 10, 11] },
  { name: "SmolLM3 3B", test: "IFEval", llama: [16, 18, 18, 16, 16], et: [17, 14, 14, 14, 18] },
  { name: "LFM2.5 1.2B", test: "BFCL", llama: [26, 26, 26, 26, 26], et: [24, 23, 22, 22, 21] },
  { name: "Llama 3.2 3B", test: "BFCL", llama: [23, 23, 23, 23, 23], et: [19, 21, 20, 18, 20] },
  { name: "Qwen3 1.7B", test: "BFCL", llama: [28, 28, 28, 28, 28], et: [24, 25, 25, 25, 25] },
  { name: "SmolLM3 3B", test: "BFCL", llama: [0, 0, 0, 0, 0], et: [22, 26, 23, 27, 23] },
];

// Pass rates out of 30 from the benchmark matrix (latencyLinks.matrix), per chip in latencyChips order (the
// matrix's D9400 column is the Dimensity 9500s). The two setups that answered worst: Gemma 3 on GSM8K maths, and
// SmolLM3 on BFCL function calls.
export const latencyQuality = {
  of: 30,
  gemmaMaths: { llama: [14, 12, 12, 14, 14], et: [0, 0, 2, 0, 1] },
  smolCalls: { llama: [0, 0, 0, 0, 0], et: [22, 26, 23, 27, 23] },
};

// Five same-file repeats, on 7 September 2026, from the reruns post (rerunsTiming in lib/openweights-reruns.ts, the
// "repeat" rows): five ExecuTorch 8da4w files (three models, at different windows) on two phones, each run twice,
// none of them a llama.cpp file. Median prompt-reading time in ms (ttft), prompt-reading speed in tokens a second
// (pre) and time per output token in ms (tpot), first run then second. How far a median moved between two runs of
// the same setup is how close two setups can be before one pass can't tell them apart.
export const latencyRepeats: { label: string; a: { ttft: number; pre: number; tpot: number }; b: { ttft: number; pre: number; tpot: number } }[] = [
  { label: "LFM2.5-1.2B, Exynos 2400, 4k", a: { ttft: 460, pre: 195, tpot: 34 }, b: { ttft: 516, pre: 180, tpot: 37.5 } },
  { label: "LFM2.5-1.2B, D9500s, 16k", a: { ttft: 354, pre: 262, tpot: 25.9 }, b: { ttft: 368, pre: 259, tpot: 26.2 } },
  { label: "LFM2.5-1.2B, D9500s, 32k", a: { ttft: 366, pre: 257, tpot: 26.3 }, b: { ttft: 392, pre: 237, tpot: 28.8 } },
  { label: "LFM2.5-2.6B, D9500s, 2k", a: { ttft: 882, pre: 108, tpot: 60.3 }, b: { ttft: 872, pre: 110, tpot: 59.6 } },
  { label: "Qwen3-1.7B, D9500s, 2k", a: { ttft: 532, pre: 174, tpot: 45.1 }, b: { ttft: 532, pre: 174, tpot: 45.7 } },
];
