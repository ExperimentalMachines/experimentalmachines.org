// Every value is copied from github.com/alpharomercoma/torchneuronx
// (REPORT.md and REPORT-EXTENSIONS.md, results committed under */results/).
// Section numbers below (§N) are those reports' sections: §1-12 in REPORT.md,
// §13 on in REPORT-EXTENSIONS.md. GPU serving values are from MI300X-vs-H200
// REPORT.md section 4.1, the same model, request shape and metric schema. The
// conditions that differ are listed in `servingConditions` and shown under the figure.

export const neuronLinks = {
  repo: "https://github.com/alpharomercoma/torchneuronx",
  gpuRepo: "https://github.com/alpharomercoma/MI300X-vs-H200",
  deck: "https://docs.google.com/presentation/d/1ya_FQCdA86mOHMK_VsPfgzmaG3NsbloIkc4ye1r2Ltc/edit?usp=sharing",
};

// Llama 3.1 8B Instruct, BF16, 1024 in / 1024 out, one accelerator each,
// output tokens per second over all streams. inf2 is compiled for 2,048 tokens
// of context and 32 sequences (config A, REPORT.md §5); its KV cache costs
// 128 KiB a token, room for about 48 such sequences on 32 GB (§34.5).
export const serving = {
  concurrency: [1, 4, 8, 16, 32, 64, 128, 256],
  inf2: [15.7, 61.4, 119.3, 226.6, 415.5, null, null, null] as (number | null)[],
  mi300x: [195, 603, 1137, 2066, 3443, 4956, 7022, 8085] as (number | null)[],
  h200: [199, 761, 1445, 2674, 4486, 6806, 9937, 11337] as (number | null)[],
  // TPOT p50 on inf2, ms, c1 to c32: decode stays flat while aggregate scales 26x.
  inf2Tpot: [63.2, 64.3, 65.4, 67.4, 70.8],
  // TTFT p50 on inf2, ms, c1 to c32 (REPORT.md §5). The growth is queueing (§33.3).
  inf2Ttft: [399, 988, 1765, 3333, 6409],
  // NeuronCore utilisation on inf2, %, c1 to c32 (REPORT.md §5).
  inf2Busy: [95.6, 95.1, 94.4, 93.8, 93.3],
  // GPU TPOT, ms, c1 to c256 (MI300X-vs-H200 REPORT.md, the table under section 4.1).
  mi300xTpot: [4.99, 6.45, 6.73, 7.42, 9.07, 12.64, 18.0, 30.97],
  h200Tpot: [5.0, 5.21, 5.46, 5.87, 7.0, 9.21, 12.59, 21.55],
  kvPerTokenKiB: 128,
  kvRoom: 48,
};

// $ per 1M output tokens = $/hr / (tok/s x 3600) x 1e6. On-demand list
// prices: us-west-2 for inf2 (AWS pricing API), the providers' published
// GPU-hour rates for the two GPUs (§33.2).
export const cost = [
  { device: "inf2.xlarge, 1x Inferentia2", rate: 0.7582, matched: 0.507, best: 0.507, bestAt: 32, bestTok: 415.5, matchedTok: 415.5 },
  { device: "MI300X, 1 GPU", rate: 2.59, matched: 0.209, best: 0.089, bestAt: 256, bestTok: 8085, matchedTok: 3443 },
  { device: "H200, 1 GPU", rate: 4.5, matched: 0.279, best: 0.11, bestAt: 256, bestTok: 11337, matchedTok: 4486 },
];

// The like-for-like AWS rental that neither study ran (§33.5).
export const untestedGpu = { instance: "g6e.xlarge", gpu: "L40S", rate: 1.861 };

// §33.1. No run-date row: the plotted inf2 points are dated 2026-07-29 (inf2/results/serve/llama31_base_short/
// isl1024_osl1024_c*.json) and every commit of the GPU study's repo 2026-07-28, so the two serving sweeps do not
// differ by month. The MI300X caveat is that study's own "largest caveat" (its REPORT.md and METHODOLOGY.md).
export const servingConditions = [
  ["vLLM, the serving software", "0.16, the newest AWS deep learning image that boots on these chips", "0.26 on the GPUs"],
  ["PyTorch", "2.9.1", "2.11.0"],
  ["Cloud", "AWS us-west-2, on-demand list price", "DigitalOcean (MI300X), Nebius (H200), published GPU-hour rates"],
  ["Access", "an AWS instance with one chip", "the MI300X through a virtual function (SR-IOV) that presents the whole GPU; the H200 not virtualized that way"],
  ["Device memory", "32 GB", "192 GB (MI300X), 141 GB (H200)"],
];

// The LoRA fine-tune both training chips ran (REPORT.md §4, §15.1): Llama 3.1 8B
// Instruct, LoRA r16/alpha32, bf16, micro-batch 1, grad-accum 8, dolly-15k, packed,
// 3 epochs, 645 optimizer steps of 16,384 tokens, seed 42, recompute on.
export const fineTune = { dataset: "dolly-15k", steps: 645, epochs: 3, tokensPerStep: 16384, rank: 16, accumulate: 8 };

// One chip each: trn1.2xlarge (2 NeuronCores v2, TP=2, 32 GiB HBM, $1.34/hr, us-west-2) and
// trn2.3xlarge (8 NeuronCores v3 as 4 logical, TP=4, 96 GiB HBM, $2.235/hr, sa-east-1, §15.1, §15.5).
// Steady-state tokens per second, all from the §15 ladder on the original Trainium2 chip (§21.3,
// re-verified in §23.2): 1.20x at 2048 and 1.92x at 4096. trn1 at 4096 is a 20-step probe (§13.6).
// MFU is left out: the study's audit found its FLOP model unreliable as utilisation (§30.1).
export const chips = {
  trn1: { name: "Trainium1", instance: "trn1.2xlarge", rate: 1.34, hbm: 32, cores: 2, region: "us-west-2" },
  trn2: { name: "Trainium2", instance: "trn2.3xlarge", rate: 2.235, hbm: 96, cores: 4, region: "sa-east-1" },
};

export const ladder = [
  { seq: 2048, trn1: 2951.8 as number | null, trn2: 3532.8 },
  { seq: 4096, trn1: 3575.0 as number | null, trn2: 6878.4 },
  { seq: 8192, trn1: null as number | null, trn2: 8310.5 },
];

// The whole 3-epoch job at 2,048 tokens, counting time outside the timed steps:
// trn1 645 x 16,384 / 7,333.66 s = 1,441.0 tok/s (§23.4); trn2 3,181.0 tok/s on the
// original chip (§23.2). Trainium2 came as a non-refundable 24-hour Capacity Block,
// $53.64, the shortest sold, as on-demand capacity was never free (§15.5); §30.3 asks
// that the block-allocated cost be shown beside the per-hour one. trn1Timed: the trn1
// job's median step and wall clock (trn1/results/train/llama31_lora.json), so
// 645 x 5,550.43 ms of 7,333.66 s fell inside the timed steps.
export const endToEnd = { trn1: 1441.0, trn2: 3181.0, block: 53.64, trn1Timed: { medianStepMs: 5550.43, wallS: 7333.66 } };

// §25.1: longer examples raised the steady-state rate but not the whole job's.
// trn2 at 8,192 (gradient checkpointing on) against its own 2,048 lane, both full
// 3-epoch runs on the replacement chip: 3,266.0 against 3,281.8 tok/s end to end.
// trn1 at 4,096 against its 2,048 lane: 0.98x end to end. Well under half of each
// long job's wall clock fell inside the timed steps (36.6% to 40.3%).
export const longerExamples = { trn2At8192: 3266.0, trn2At2048: 3281.8, trn1At4096Ratio: 0.98 };

// §20: the primary lane on two physical Trainium2 chips. The same 2.4% is the
// spread of three seeds on one trn1 (§20), the study's noise floor.
export const replication = { original: 3532.8, replacement: 3618.0, finalLoss: 1.1489 };

// What each training objective did on one Trainium1 (§32.1). ORPO's 30-step lanes measured speed and
// their loss rose; a 150-step lane went to NaN (§32.4, §32.10), so it "runs" rather than "works".
// Pretraining's number is the NeuronTrainer lane on one of two NeuronCores, loss 11.05 to 7.74 over a
// 122,880-token probe (§32.11); the per-step recompile was a separate hand-written loop (§32.8).
// DPO: the reference forward compiles when precomputed before training, then the lane fails in a
// host transfer (§32.5.1). GRPO/RLVR: no generate() on the training model class (§32.7).
export const objectives = [
  { stage: "Fine-tuning (SFT), LoRA", model: "Llama 3.1 8B", status: "works", number: "2,952 tok/s at 2,048 tokens" },
  { stage: "Preference tuning, ORPO", model: "Llama 3.1 8B", status: "runs", number: "1,181 tok/s at 1,024 tokens; its loss rose in short test runs" },
  {
    stage: "Pretraining from scratch",
    model: "362M, the SmolLM2-360M design",
    status: "works",
    number: "4,573 tok/s on one of the chip's two cores through the training library, loss falling over a short probe. A separate hand-written loop recompiled every step.",
  },
  {
    stage: "Preference tuning, DPO",
    model: "Llama 3.1 8B",
    status: "unresolved",
    number: "compiles once the reference model's scores are computed before training; the run then fails copying them off the chip",
  },
  { stage: "Online RL, GRPO and RLVR", model: "Qwen3 1.7B", status: "blocked", number: "the training library's model cannot write replies (no generate())" },
] as const;

// Full fine-tuning, every weight (§25.2): TinyLlama 1.1B ran on both chips (7,209.1 and 8,811.6
// tok/s); Qwen3 1.7B ran out of memory on Trainium1 (19.46 GB peak against 16 GB) and ran on Trainium2.

// Held-out loss on the same rows on both chips, split seed 20260805 (§19.4).
export const qualityGate = [
  { chip: "Trainium1", from: 2.1491, to: 1.251 },
  { chip: "Trainium2", from: 2.1481, to: 1.2652 },
];

// Speculative decoding on trn1 (§36): Llama 3.1 8B target, Llama 3.2 1B draft,
// NxD Inference fused speculation, TP=2, batch 1, greedy, Spec-Bench 39 prompts in
// 13 categories, 43k tokens. k = draft tokens per call; agreement = share of
// drafted tokens the target accepted. Greedy speculation leaves the output
// unchanged (§13.11, "identical greedy output").
export const specDecode = [
  { k: 0, tok: 31.61, agreement: null },
  { k: 2, tok: 44.51, agreement: 96.6 },
  { k: 3, tok: 56.41, agreement: 92.8 },
  { k: 4, tok: 64.3, agreement: 88.8 },
  { k: 5, tok: 70.37, agreement: 85.9 },
  { k: 6, tok: 73.86, agreement: 82.4 },
  { k: 7, tok: 77.34, agreement: 80.4 },
  { k: 10, tok: 78.47, agreement: 70.9 },
];
export const specBench = { prompts: 39, categories: 13 };

// Every distinct graph is compiled ahead of time (REPORT.md §3). Same serving config, same
// graphs, different weights: the fine-tune's boot compiled 0 new graphs. No boot of the
// original weights on a full cache was timed, so 548 s is not a saving the fine-tune made.
export const startup = [
  { label: "First ever boot, compiling every step", seconds: 2372, note: "cold cache" },
  { label: "Fine-tuned weights, every compiled step reused", seconds: 548, note: "warm cache, 0 new compiled graphs" },
];

// REPORT-EXTENSIONS §34.6, with rows narrowed to what the committed results show. Pretraining
// trained at 362M and at a 386M variant (pretrain_nt_386m_16h_tp1/_tp2.json), and a 1.7B model failed
// its compile on memory (pretrain_nt_smollm2_1.7b_tp2.failure.json): about 400M is the largest size
// that trained, not a measured ceiling. Full fine-tuning is split from LoRA (§25.2). Online RL names
// what was tested; the missing generate() blocks any method that samples in the loop (§32.7). The
// serving-where-capacity row is the study's judgment (§34.4), not a measurement, and says so.
export const decision = [
  ["LoRA fine-tuning of a supported model, at fixed input sizes", "strong fit"],
  ["Full fine-tuning", "ran at 1.1B on both chips; at 1.7B only on Trainium2, Trainium1 ran out of memory"],
  ["Preference tuning (ORPO)", "runs; its short tests did not show it learning"],
  ["Pretraining a small model from scratch", "works at 362M and 386M parameters on one Trainium1; a 1.7B model did not fit its memory"],
  ["Online RL (GRPO and RLVR tested)", "blocked: any online RL method hits the same wall"],
  ["Serving an 8B model at the lowest cost", "a single GPU was cheaper per token"],
  ["Serving where GPUs can't be rented, or data must stay in one place", "the study's judgment, not a measurement: reasonable, up to 32 streams"],
  ["A model type outside the export tool's list", "a wall, not a tuning problem"],
] as const;

// 30 minutes at concurrency 8, config A, seven iterations (REPORT.md §6). TTFT p99 per round, ms, from
// inf2/results/sustained/sustained.json: 3,638.69 in round 1, then 3,117.90 to 3,135.37. REPORT.md §6's
// "spread 1.6%" does not reproduce from those rounds, so the page shows the rounds instead.
export const sustained = { first: 118.8, last: 119.3, retention: 100.4, streams: 8, ttftP99: { first: 3638.69, min: 3117.9, max: 3135.37 } };
