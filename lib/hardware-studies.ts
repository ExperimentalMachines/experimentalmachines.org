// Four studies published in their own repositories, copied from their reports. Each post on this site is the
// short version, and the repository keeps the full report and every raw result. The covers read these too, so a
// cover cannot drift from the page it opens.
//
// MI300X-vs-H200: REPORT.md. snapdragon-vs-m5: REPORT.md and shared/comparison.txt. snapdragon-vs-mediatek:
// README.md. copilot-local-bench: RESULTS.md, generated 2026-10-20 from results/tasks/rows.jsonl.

const me = "https://github.com/alpharomercoma";

const gpuRepo = `${me}/MI300X-vs-H200`;
export const gpuLinks = {
  repo: gpuRepo,
  report: `${gpuRepo}/blob/main/REPORT.md`,
  method: `${gpuRepo}/blob/main/METHODOLOGY.md`,
};

// Each GPU's memory as it reported it, in GiB, and its power limit in watts (REPORT.md section 2).
export const gpuMachines = { mi300x: { gib: 191.7, watts: 750 }, h200: { gib: 140.4, watts: 700 } };

// The KV cache vLLM's logs reported on Llama 3.3 70B FP8 (REPORT.md section 5.1). weightsGb is the same FP8
// weights on both, in GB.
export const gpuKv = {
  mi300x: { gib: 102.25, tokens: 335040, concurrency: "20.45" },
  h200: { gib: 55.6, tokens: 182176, concurrency: "11.12" },
  advantage: "1.84",
  memory: "1.36",
  weightsGb: 70,
};

// Who won what: REPORT.md section 1, with the models named (section 2.1) and the 70B prefill-heavy row from section
// 5, which the summary leaves out. Workload, winner and margin as the report gives them. The page adds training from
// gpuTraining, so its ratios are computed from the two speeds.
export const gpuWinners = [
  ["gpt-oss-120b (mixture-of-experts), concurrency 1", "H200", "2.72×"],
  ["Llama 3.1 8B, prefill-heavy, concurrency 256", "H200", "2.06×"],
  ["Llama 3.1 8B, balanced, concurrency 256", "H200", "1.40×"],
  ["Llama 3.1 8B, concurrency 1", "Tie", "1.02×"],
  ["Llama 3.3 70B FP8, concurrency 1", "H200", "1.12×"],
  ["Llama 3.3 70B FP8, balanced, concurrency 128", "MI300X", "1.14×"],
  ["Llama 3.3 70B FP8, decode-heavy, concurrency 256", "MI300X", "1.08×"],
  ["Llama 3.3 70B FP8, prefill-heavy, concurrency 256", "H200", "1.26×"],
  ["Llama 3.3 70B BF16 (141 GB of weights)", "MI300X", "H200 cannot serve it: no memory left for the KV cache"],
];

// Each data-sheet line, MI300X first: the listed peak without sparsity, and the best measured result (REPORT.md
// sections 1, 3.1 and 3.2). Matrix maths in TFLOP/s, bandwidth in GB/s. The measured matrix result is the best size
// tested, each size the median of 200 runs; the measured bandwidth is the best of five BabelStream kernels (dot).
export const gpuSheet = [
  { label: "BF16 matrix maths", unit: "TFLOP/s", paper: [1307.4, 989.4], measured: [619.4, 772.9] },
  { label: "FP8 matrix maths", unit: "TFLOP/s", paper: [2614.9, 1978.9], measured: [1078.8, 1313.8] },
  { label: "Memory bandwidth", unit: "GB/s", paper: [5300, 4800], measured: [4012.7, 4464.8] },
];
// Memory on the data sheet, in GB, MI300X first.
export const gpuCapacityGb = [192, 141];

// Llama 3.3 70B FP8 serving (REPORT.md section 5): shape, concurrency, output tok/s on the MI300X and on the H200,
// and the leader as the report gives it. The grid is reduced to 1, 8, 32, 128 and 256, and to 1, 32 and 256 for 8k
// in and 1k out.
export const gpu70b: [string, number, number, number, string][] = [
  ["1k/1k", 1, 43, 48, "H200 1.12×"],
  ["1k/1k", 8, 243, 350, "H200 1.44×"],
  ["1k/1k", 32, 792, 949, "H200 1.20×"],
  ["1k/1k", 128, 1873, 1637, "MI300X 1.14×"],
  ["1k/1k", 256, 1625, 1465, "MI300X 1.11×"],
  ["1k/8k", 1, 43, 47, "H200 1.10×"],
  ["1k/8k", 8, 232, 329, "H200 1.42×"],
  ["1k/8k", 32, 669, 635, "MI300X 1.05×"],
  ["1k/8k", 128, 825, 766, "MI300X 1.08×"],
  ["1k/8k", 256, 827, 763, "MI300X 1.08×"],
  ["8k/1k", 1, 39, 44, "H200 1.12×"],
  ["8k/1k", 32, 227, 284, "H200 1.25×"],
  ["8k/1k", 256, 231, 290, "H200 1.26×"],
];

// gpt-oss-120b (REPORT.md section 6): billions of weights in all and used per token (about), GB of MXFP4 weights,
// and the H200's lead at 1 and 256 requests, 1k in and 1k out. decodePeak is the share of each GPU's FP8 peak that
// decode-shaped matrix maths reached, MI300X first (section 3.1).
export const gpuMoe = { total: 117, active: 5, weightsGb: 63, at1: "2.72×", at256: "1.61×", decodePeak: [12.5, 35.5] };

// Llama 3.1 8B, 8k in and 1k out (REPORT.md section 4.3): where the MI300X's output peaked, at what tok/s, what it
// fell to at 256, and the H200's lead at that peak.
export const gpu8bPrefill = { peakAt: 64, peak: 1265, at256: 847, leadAtPeak: "1.40×" };

// Llama 3.3 70B in BF16 (REPORT.md section 8): its weights in GB, the MI300X's output tok/s at 1 and 32 requests,
// and the error the H200 stopped with.
export const gpu70bBf16 = { weightsGb: 141, mi300x: { at1: 26, at32: 530 }, h200Error: "No available memory for the cache blocks" };

// Llama 3.1 8B BF16, 1k in and 1k out: concurrency, output tok/s and ms per token on each GPU, and the ratio.
export const gpuBalanced = [
  [1, 195, 199, "1.02×", 4.99, "5.00"],
  [4, 603, 761, "1.26×", 6.45, 5.21],
  [8, 1137, 1445, "1.27×", 6.73, 5.46],
  [16, 2066, 2674, "1.29×", 7.42, 5.87],
  [32, 3443, 4486, "1.30×", 9.07, "7.00"],
  [64, 4956, 6806, "1.37×", 12.64, 9.21],
  [128, 7022, 9937, "1.42×", "18.00", 12.59],
  [256, 8085, 11337, "1.40×", 30.97, 21.55],
];

const laptopRepo = `${me}/snapdragon-vs-m5`;
export const laptopLinks = {
  repo: laptopRepo,
  report: `${laptopRepo}/blob/main/REPORT.md`,
  method: `${laptopRepo}/blob/main/METHODOLOGY.md`,
};

export const laptopGemma = { m5Gpu: 5603.7, x2Gpu: 1920.5, m5Cpu: 889.2, x2Cpu: 1689.3 };

// How the llama.cpp lane ran (METHODOLOGY.md, Lane A; REPORT.md section 1). Prefill prompts of 512 and 2,048 tokens on the
// GPU and 512 on the CPU, decode of 128 tokens, 5 runs after a discarded first run. The thread counts each machine swept,
// and each machine's memory bandwidth in GB/s (METHODOLOGY.md, "The two machines, as configured").
export const laptopRun = {
  runs: 5,
  reply: 128,
  threads: { m5: [4, 6, 8, 10], x2: [4, 8, 12, 18] },
  bandwidth: { m5: 153, x2: 152 },
};

// The closest llama.cpp call, Gemma 3 1B CPU decode at each machine's best thread count: mean and standard deviation of
// the 5 runs, tok/s, as llama-bench printed them (apple-m5/results/run-20260727-233449/llm/cpu_gemma-3-1b-it_Q4_0.md and
// snapdragon-x2-elite/results/llm-20260727-081540/cpu_gemma-3-1b-it_Q4_0.md).
export const laptopCloseCall = { m5: { mean: 116.3, sd: 6.01 }, x2: { mean: 127.94, sd: 0.55 } };

// PyTorch 2.8.0 training (REPORT.md section 3; shared/train_bench.py and the train_*.json results): one transformer block,
// 1,024 wide with 16 heads, batches of 8 × 512 tokens, fp32, AdamW. TFLOP/s for the training step at each thread count,
// and for a plain 4,096 × 4,096 matrix multiply.
export const laptopTraining = {
  block: { width: 1024, heads: 16, batch: 8, seq: 512 },
  m5: { cpu: { 4: 1.079, 10: 1.254 }, gpu: 2.295, matmul: 2.085 },
  x2: { cpu: { 4: 0.11, 12: 0.117, 18: 0.113 }, matmul: { 4: 0.127, 12: 0.121, 18: 0.126 } },
};

// llama-perplexity on Gemma 3 1B, byte-identical wikitext-2 corpus, 40 chunks, GPU backend (REPORT.md section 1, "What
// that speed costs"). Each value with the tool's own ± estimate.
export const laptopQuality = [
  { quant: "Q4_0", m5: 34.4694, m5Err: 1.3, x2: 34.6233, x2Err: 1.31 },
  { quant: "Q4_K_M", m5: 29.5493, m5Err: 1.08, x2: 29.5508, x2Err: 1.08 },
];

const phoneRepo = `${me}/snapdragon-vs-mediatek`;
export const phoneLinks = {
  repo: phoneRepo,
  mediatek: `${phoneRepo}/blob/main/dimensity-9500s/REPORT.md`,
  qualcomm: `${phoneRepo}/blob/main/snapdragon-8-elite/REPORT.md`,
  ultimate: `${phoneRepo}/blob/main/dimensity-9500s/results-ultimate/SUMMARY.md`,
};

export const phoneMatmul = { elite: 479, dimensity: 67 };

// Each GPU against its own CPU, in GFLOP/s. The CPU side is ggml's CPU backend with no thread count set, which runs
// 4 threads ("ggml CPU backend, 4 threads default", snapdragon-8-elite/results/gpu_matmul_bench.txt; the Dimensity's
// bench code makes the same call). Matrix multiplication at 4096³: that file (OpenCL) and
// dimensity-9500s/results/gpu_matmul_bench.txt (Vulkan, coopmat with f32 accumulation). The training step at D=1024,
// T=2048: snapdragon-8-elite/results/gpu_trainstep_bench.txt (OpenCL) and
// dimensity-9500s/results/gpu_training_throughput.txt (Vulkan, coopmat f32).
export const phoneGpuCpu = {
  matmul: { elite: { gpu: 479.0, cpu: 69.6 }, dimensity: { gpu: 67.4, cpu: 40.0 } },
  trainStep: { elite: { gpu: 403.3, cpu: 62.5 }, dimensity: { gpu: 42.9, cpu: 39.3 } },
};

// Vulkan on both GPUs, in GFLOP/s, at the sizes both ran: matrix multiplication at 1024³
// (snapdragon-8-elite/results/gpu_matmul_vulkan.txt, its OpenCL figure from gpu_matmul_bench.txt, and the Dimensity's
// coopmat f32 column) and the training step at D=1024 (gpu_trainstep_bench.txt, its Vulkan section).
export const phoneSameApi = {
  matmul: { eliteOpenCL: 421.7, eliteVulkan: 110.0, dimensityVulkan: 37.0 },
  trainStep: { eliteOpenCL: 403.3, eliteVulkan: 113.6, dimensityVulkan: 42.9 },
};

// The Dimensity's training step at D=2048, its fastest size (dimensity-9500s/results/gpu_training_throughput.txt).
export const phoneTrainStep2048 = { gpu: 50.3, cpu: 36.9 };

// Final loss of the small MLP after 60 epochs, on the GPU through Vulkan and the same program on the CPU (each
// REPORT.md, GPU training). The Dimensity's GPU run needed GGML_VK_DISABLE_COOPMAT=1.
export const phoneTrainLoss = { elite: { gpu: 0.12452, cpu: 0.12452 }, dimensity: { gpu: 0.3, cpu: 0.13 } };

// NPU latency in ms over 30 runs (snapdragon-8-elite/results/npu_matmul_htp.txt; dimensity-9500s/results/
// npu_matmul_mdla.txt, the run whose best was 1.95 ms). The page reports the best.
export const phoneNpuLatency = { elite: { avg: 0.5, best: 0.5 }, dimensity: { avg: 3.85, best: 1.95 } };

// The Dimensity rerun of 27 July in HyperOS Ultimate mode while charging (dimensity-9500s/results-ultimate/SUMMARY.md):
// the top of CPU prefill in tok/s, and GPU matrix multiplication at 4096³ in GFLOP/s late in a 17-minute back-to-back
// run. qrdSpread is the same file's "reproduced within about 4 to 7%" for the QRD.
export const phoneUltimate = { prefill: { before: 74, after: 79 }, matmul: { before: 67, after: 45 }, minutes: 17, qrdSpread: [4, 7] };

const phoneTimesCpu = (r: { gpu: number; cpu: number }) => `${(r.gpu / r.cpu).toFixed(1)}×`;

export const phoneTable = [
  ["NPU", "Hexagon HTP V79", "MDLA (NPU 890)"],
  [
    "NPU runtime access",
    "QNN runtime public on Maven Central, over public FastRPC",
    "NeuroPilot 8.2.26, preinstalled as public system libraries",
  ],
  [
    "NPU test, 8 int8 layers of 32×2048×2048, best of 30 runs",
    `4,307 GOPS, ${phoneNpuLatency.elite.best.toFixed(2)} ms; the average was the same`,
    `1,100 to 1,470 GOPS, 1.46 to ${phoneNpuLatency.dimensity.best.toFixed(2)} ms; one run averaged ${phoneNpuLatency.dimensity.avg} ms`,
  ],
  ["NPU inference, 16-bit (fp16)", "1,089 GFLOP/s", "Runs, not quantified"],
  ["CPU", "2× Oryon at 4.09 GHz and 6× at 2.78 GHz", "1× X925 at 3.73 GHz, 3× X4 and 4× A720"],
  ["Gemma 3 1B Q4, CPU prefill and decode, 8 threads", "171 to 173 and 62 to 64 tok/s", "58 to 74 and 22 to 31 tok/s"],
  ["GPU", "Adreno 830", "Immortalis-G925 MC11"],
  ["Gemma 3 1B Q4, GPU prefill and decode", "717 to 723 and 41.5 to 42.5 tok/s, OpenCL", "About 39 and about 27 tok/s, Vulkan"],
  [
    "GPU matrix multiplication, 4096³, 32-bit (f32) inputs",
    `${Math.round(phoneGpuCpu.matmul.elite.gpu)} GFLOP/s on OpenCL, ${phoneTimesCpu(phoneGpuCpu.matmul.elite)} its CPU`,
    `${Math.round(phoneGpuCpu.matmul.dimensity.gpu)} GFLOP/s on Vulkan, ${phoneTimesCpu(phoneGpuCpu.matmul.dimensity)} its CPU`,
  ],
  [
    "The same at 1024³, Vulkan on both",
    `${phoneSameApi.matmul.eliteVulkan} GFLOP/s (${Math.round(phoneSameApi.matmul.eliteOpenCL)} on OpenCL)`,
    `${phoneSameApi.matmul.dimensityVulkan} GFLOP/s`,
  ],
  [
    "Transformer-layer training step at D=1024, GPU and CPU",
    `${Math.round(phoneGpuCpu.trainStep.elite.gpu)} and ${phoneGpuCpu.trainStep.elite.cpu} GFLOP/s, ${phoneTimesCpu(phoneGpuCpu.trainStep.elite)}, OpenCL; ${phoneSameApi.trainStep.eliteVulkan} on Vulkan`,
    `${phoneGpuCpu.trainStep.dimensity.gpu} and ${phoneGpuCpu.trainStep.dimensity.cpu} GFLOP/s, ${phoneTimesCpu(phoneGpuCpu.trainStep.dimensity)}, Vulkan; ${phoneTrainStep2048.gpu} and ${phoneTrainStep2048.cpu}, ${phoneTimesCpu(phoneTrainStep2048)}, at D=2048`,
  ],
  [
    "GPU training of a small MLP (ggml, AdamW)",
    `Vulkan, no workaround; final loss ${phoneTrainLoss.elite.gpu.toFixed(3)}, the same as its CPU`,
    `Vulkan with GGML_VK_DISABLE_COOPMAT=1, backward pass on the CPU in that build; final loss ${phoneTrainLoss.dimensity.gpu.toFixed(2)} against ${phoneTrainLoss.dimensity.cpu.toFixed(2)} on its CPU`,
  ],
];

const copilotRepo = "https://github.com/ExperimentalMachines/copilot-local-bench";
export const copilotLinks = {
  repo: copilotRepo,
  results: `${copilotRepo}/blob/main/RESULTS.md`,
  protocol: `${copilotRepo}/blob/main/PROTOCOL.md`,
};

// The ten registered configurations: passed of 24 tasks, median seconds per run, and spend per completed task
// where it has a basis ($0.89 an hour of agent time on the rented 4090, credits at $0.01 on hosted plans).
export const copilotCells = [
  { name: "Copilot Free (education), Auto", passed: 24, wall: 54.7, cost: "$0.011" },
  { name: "Copilot Pro+, top model pinned", passed: 24, wall: 62.7, cost: "$0.582" },
  { name: "Copilot Pro, Auto", passed: 23, wall: 63.2, cost: "$0.148" },
  { name: "Copilot Pro+, Auto", passed: 22, wall: 57.9, cost: "$0.169", primary: true },
  { name: "Gemma 4 on the RTX 4090", passed: 14, wall: 50.2, cost: "$0.098" },
  { name: "Qwen3.6 on the RTX 4090", passed: 10, wall: 600.0, cost: "$0.218", primary: true },
  { name: "gpt-oss-20b on the RTX 4090", passed: 10, wall: 31.7, cost: "$0.022" },
  { name: "Gemma 4 on the MacBook Air", passed: 10, wall: 480.6, cost: "Not measured" },
  { name: "gpt-oss-20b on the MacBook Air", passed: 7, wall: 227.3, cost: "Not measured" },
  { name: "Qwen3.6 on the MacBook Air", passed: 7, wall: 600.1, cost: "Not measured" },
];

// What the scorecard's cost leaves out: each plan's monthly price, and the per-use rates it does count
// (RESULTS.md, "Spend per completed task").
export const copilotPlans = [
  { plan: "Free (education)", monthly: 0 },
  { plan: "Pro", monthly: 10 },
  { plan: "Pro+", monthly: 39 },
];
export const copilotRates = { creditUsd: 0.01, gpuHourUsd: 0.89 };

// The model "Copilot Pro+, top model pinned" ran on every run (RESULTS.md, "Hosted versus offline tools").
export const copilotPinnedModel = "gpt-6-astra";

// Task counts: PROTOCOL.md section 2 planned 36 tasks, 12 per repository, with a floor of 24; the analysis of record
// is the 24 every configuration ran.
export const copilotTasks = { planned: 36, repos: 3, analysed: 24 };

// The model files per machine (PROTOCOL.md section 3). gpt-oss-20b is the same file on both.
export const copilotFiles = {
  qwen36: { rtx: "UD-IQ4_XS", air: "UD-Q3_K_XL" },
  gemma4: { rtx: "UD-Q4_K_XL", air: "UD-IQ4_XS" },
  oss20b: "F16 with MXFP4 experts",
};

// Why the primary local cell missed (RESULTS.md, "Where the wait goes", row 4090-qwen36, and line 50): runs at the
// 600 s cap, and runs in a tool loop (100 or more tool calls, 80% or more to one tool, analysis/bottlenecks.py). Per run
// in results/tasks/rows.jsonl and each trace: 10 of the 13 loops call read_agent on agents that do not exist ("Agent
// not found"), the other 3 poll a shell with read_bash; 12 of the 13 capped runs are loops (the 13th loop, ow-02,
// passed). The one capped run outside a loop (pme-05) would have fit under 600 s with the network time removed (the
// desk-equivalent estimate).
export const copilotPrimaryMiss = { atCap: 13, loops: 13, agentLoops: 10, cappedLoops: 12, timeLeftWithoutNetwork: 1 };

// The ninth Holm-corrected comparison, not against Pro+ on Auto, so not in the interval chart: the same gpt-oss-20b
// file on the 4090 against the MacBook Air (RESULTS.md, "Secondary contrasts").
export const copilotSameFile = { label: "gpt-oss-20b, RTX 4090 against MacBook Air", gap: 12, low: -4, high: 29, verdict: "no difference declared" };

// Reasoning on against off, passed of 24, both exploratory and with agent and model on one 4090 (RESULTS.md, "Where the
// wait goes": 4090c-mellum21 / 4090c-mellum21think and 4090c-qwen36 / 4090c-qwen36think).
export const copilotReasoning = [
  { model: "Mellum 2.1", off: 4, on: 11 },
  { model: "Qwen3.6", off: 12, on: 3 },
];

// Checked after the study on the same files: Copilot CLI and pi, both with agent and model on one 4090. Exploratory,
// outside every contrast. Passed of 24 and median seconds per run (RESULTS.md, "Where the wait goes", 4090c-* and
// 4090p-* rows). The Copilot CLI repeat of Qwen3.6 passed 9.
export const copilotHarness = [
  { model: "gpt-oss-20b", cli: { passed: 7, wall: 29.7 }, pi: { passed: 10, wall: 14.2 } },
  { model: "Qwen3.6-35B-A3B", cli: { passed: 12, wall: 339.9 }, pi: { passed: 18, wall: 43.5 } },
  { model: "Gemma 4 26B-A4B", cli: { passed: 13, wall: 37.4 }, pi: { passed: 13, wall: 31.0 } },
  { model: "Qwen3.8-27B", cli: { passed: 17, wall: 79.6 }, pi: { passed: 22, wall: 72.0 } },
  { model: "Mellum 2.1 12B, thinking", cli: { passed: 11, wall: 113.9 }, pi: { passed: 8, wall: 38.7 } },
];
export const copilotRerun = { model: "Qwen3.6", first: 12, second: 9 };

// The same results as numbers, for the charts. MI300X-vs-H200 REPORT.md sections 5, 9 and 4.5. The training ratios
// are computed on the page from the two speeds: the report's eager 1.32× rounds 1.315.
export const gpuTail = [
  { label: "1k in, 1k out", mi300x: 26.3, h200: 145.6, ratio: "5.5×" },
  { label: "1k in, 8k out", mi300x: 35.0, h200: 2200.5, ratio: "62.9×" },
];
export const gpuTraining = [
  { label: "Eager", mi300x: 5101.6, h200: 6707.0 },
  { label: "Compiled", mi300x: 5603.3, h200: 7821.6 },
];
// Tokens per joule and busy-window watts, Llama 3.1 8B, 1k in and 1k out, concurrency 256: the one point the report
// gives energy for.
export const gpuEnergy = { mi300x: 10.78, h200: 16.37, watts: { mi300x: 750.3, h200: 692.7 } };

// snapdragon-vs-m5 shared/comparison.txt and REPORT.md: tok/s, Q4_0, best thread count per machine. The GPU runs through
// Metal on the M5 and llama.cpp's OpenCL build for Adreno on the X2. CPU rows carry the thread count that did best.
export const laptopDuel = [
  {
    engine: "GPU",
    rows: [
      { model: "Gemma 3 1B", test: "prefill, 512 tokens", m5: 5603.7, x2: 1920.5 },
      { model: "Gemma 3 1B", test: "prefill, 2,048 tokens", m5: 5293.4, x2: 1711.8 },
      { model: "Gemma 3 1B", test: "decode", m5: 143.8, x2: 74.5 },
      { model: "Qwen3 8B", test: "prefill, 512 tokens", m5: 642.6, x2: 306.1 },
      { model: "Qwen3 8B", test: "prefill, 2,048 tokens", m5: 561.7, x2: 254.4 },
      { model: "Qwen3 8B", test: "decode", m5: 25.6, x2: 18.2 },
    ],
  },
  {
    engine: "CPU",
    rows: [
      { model: "Gemma 3 1B", test: "prefill, 512 tokens", m5: 889.2, x2: 1689.3, threads: { m5: 10, x2: 12 } },
      { model: "Gemma 3 1B", test: "decode", m5: 116.3, x2: 127.9, threads: { m5: 6, x2: 8 } },
      { model: "Qwen3 8B", test: "prefill, 512 tokens", m5: 85.3, x2: 270.7, threads: { m5: 10, x2: 18 } },
      { model: "Qwen3 8B", test: "decode", m5: 17.2, x2: 23.4, threads: { m5: 6, x2: 12 } },
    ],
  },
];
// NPU GFLOP/s (REPORT.md section 2). fp16 is the same test on both chips. int8 is not: "ANE w8" stores the weights in
// 8 bits, "HTP QDQ" adds quantize and dequantize steps around the maths. Both are counted as the same floating-point work.
export const laptopNpuBars = [
  { label: "fp16", m5: 14137, x2: 15205 },
  { label: "int8", m5: 15593, x2: 8602 },
];
// The NPU workload (REPORT.md section 2): 16 chained 2048 × 2048 matrix multiplications at batch 1024.
export const laptopNpuShape = { layers: 16, size: 2048, batch: 1024 };
// The M5's Neural Engine running a language model through Anemll (REPORT.md section 2b), tok/s.
export const laptopAnemll = { model: "Llama 3.2 1B", prefill: 2616.2, decode: 47.0 };
// What moving from Q4_0 to Q4_K_M costs in speed on Gemma 3 1B, in percent.
export const laptopPenalty = [
  { label: "CPU prefill", m5: 43, x2: 60 },
  { label: "CPU decode", m5: 39, x2: 15 },
  { label: "GPU prefill", m5: 17, x2: 6 },
  { label: "GPU decode", m5: 38, x2: 12 },
];
export const laptopSustained = [
  { label: "Prefill kept over 10 minutes", a: 98.8, b: 99.1 },
  { label: "Decode kept over 10 minutes", a: 89.4, b: 98.2 },
];
// The same 10-minute loop in tok/s (REPORT.md section 4): Qwen3 8B Q4_0 on the GPU, a 512-token prompt and a 128-token
// reply per pass, one run per pass, started warm after the full suite. Steady rates and passes completed.
export const laptopSustainedRates = { m5: { prefill: 496.4, decode: 19.5, passes: 66 }, x2: { prefill: 305.0, decode: 17.8, passes: 24 } };

// snapdragon-vs-mediatek README.md. Each side as [low, high]; one number where the source gives one.
// Figure 1's rows, [low, high] per chip. The GPU rows are OpenCL on the Snapdragon and Vulkan on the Dimensity, the
// route each chip allows. The training step is at D=1024 on both (phoneGpuCpu); ownCpu names the phoneGpuCpu entry
// whose GPU-against-CPU multiples the row also prints.
export type PhoneBar = {
  key: "npu" | "cpuPrefill" | "cpuDecode" | "gpuPrefill" | "gpuDecode" | "matmul" | "trainStep";
  label: string;
  unit: string;
  elite: [number, number];
  dimensity: [number, number];
  aboutDimensity?: boolean;
  ownCpu?: keyof typeof phoneGpuCpu;
};
export const phoneBars: PhoneBar[] = [
  { key: "npu", label: "NPU, 8 layers in 8-bit numbers, best of 30 runs", unit: "GOPS", elite: [4307, 4307], dimensity: [1100, 1470] },
  { key: "cpuPrefill", label: "Gemma 3 1B prefill on the CPU", unit: "tok/s", elite: [171, 173], dimensity: [58, 74] },
  { key: "cpuDecode", label: "Gemma 3 1B decode on the CPU", unit: "tok/s", elite: [62, 64], dimensity: [22, 31] },
  { key: "gpuPrefill", label: "Gemma 3 1B prefill on the GPU, OpenCL against Vulkan", unit: "tok/s", elite: [717, 723], dimensity: [39, 39], aboutDimensity: true },
  { key: "gpuDecode", label: "Gemma 3 1B decode on the GPU, OpenCL against Vulkan", unit: "tok/s", elite: [41.5, 42.5], dimensity: [27, 27], aboutDimensity: true },
  { key: "matmul", label: "GPU matrix multiplication in 32-bit numbers, OpenCL against Vulkan", unit: "GFLOP/s", elite: [479, 479], dimensity: [67, 67], ownCpu: "matmul" },
  {
    key: "trainStep",
    label: "GPU training step for one model layer, OpenCL against Vulkan",
    unit: "GFLOP/s",
    elite: [Math.round(phoneGpuCpu.trainStep.elite.gpu), Math.round(phoneGpuCpu.trainStep.elite.gpu)],
    dimensity: [phoneGpuCpu.trainStep.dimensity.gpu, phoneGpuCpu.trainStep.dimensity.gpu],
    ownCpu: "trainStep",
  },
];

// copilot-local-bench RESULTS.md: each contrast against Copilot Pro+ on Auto, in points, with its 95% interval. Declared
// means the study declares a difference after the Holm correction; the first row is the primary contrast.
export const copilotContrasts = [
  { label: "Qwen3.6 on the RTX 4090", gap: -50, low: -71, high: -29, verdict: "declared, main comparison" },
  { label: "gpt-oss-20b on the RTX 4090", gap: -50, low: -71, high: -29, verdict: "declared" },
  { label: "Gemma 4 on the RTX 4090", gap: -33, low: -54, high: -12, verdict: "not declared after Holm" },
  { label: "gpt-oss-20b on the MacBook Air", gap: -62, low: -79, high: -42, verdict: "declared" },
  { label: "Qwen3.6 on the MacBook Air", gap: -62, low: -79, high: -42, verdict: "declared" },
  { label: "Gemma 4 on the MacBook Air", gap: -50, low: -71, high: -29, verdict: "declared" },
  { label: "Copilot Pro, Auto", first: true, gap: 4, low: 0, high: 12, verdict: "no difference declared" },
  { label: "Copilot Free (education), Auto", first: true, gap: 8, low: 0, high: 21, verdict: "no difference declared" },
  { label: "Copilot Pro+, top model pinned", first: true, gap: 8, low: 0, high: 21, verdict: "no difference declared" },
];

// Share of each configuration's summed agent time: prefill, decode, network and proxy, tools and CLI.
export const copilotWait = [
  { label: "Qwen3.6 on the RTX 4090", shares: [8, 32, 57, 3] },
  { label: "gpt-oss-20b on the RTX 4090", shares: [7, 38, 37, 19] },
  { label: "Gemma 4 on the RTX 4090", shares: [5, 51, 34, 10] },
  { label: "Qwen3.6 on the MacBook Air", shares: [23, 71, 1, 5] },
  { label: "gpt-oss-20b on the MacBook Air", shares: [27, 71, 1, 2] },
  { label: "Gemma 4 on the MacBook Air", shares: [32, 64, 1, 2] },
  { label: "Copilot Pro+, Auto", unsplit: 72, shares: [null, null, null, 28] },
  { label: "Copilot Pro, Auto", unsplit: 72, shares: [null, null, null, 28] },
  { label: "Copilot Free (education), Auto", unsplit: 71, shares: [null, null, null, 29] },
  { label: "Copilot Pro+, top model pinned", unsplit: 74, shares: [null, null, null, 26] },
];

// qwen3.8-27b-rtx4090-vllm docs/benchmarks/REPORT.md: Qwen3.8-27B on one RTX 4090, 2026-09-23 and 24.
const rtxRepo = `${me}/qwen3.8-27b-rtx4090-vllm`;
export const rtxLinks = {
  report: `${rtxRepo}/blob/main/docs/benchmarks/REPORT.md`,
  findings: `${rtxRepo}/blob/main/docs/benchmarks/FINDINGS.md`,
  raw: `${rtxRepo}/tree/main/results/raw`,
  review: `${rtxRepo}/tree/main/docs/benchmarks/review`,
};

export const rtxEngines = ["Ollama", "llama.cpp", "SGLang", "vLLM fp8", "vLLM int4 pinned"];

// Each engine's KV cache pool for Qwen3.8, tokens, in rtxEngines order (REPORT, "Engine comparison" and "Cache pool
// size and capacity"). Ollama ran this model one request at a time with a 32,768-token context, so it has no shared
// pool. llama.cpp: a 65,536-token shared q8_0 pool. SGLang 0.5.19: ~52.2k (51,908 on 0.5.20).
export const rtxEnginePools: (number | null)[] = [null, 65536, 52200, 84898, 246094];

// The simulated agent session (REPORT, "Test setup"). pod/run_suite.sh runs `loadgen.py agent --turns 8 --tool-tokens
// 1500 --output-len 150` with no --tool-latency, so loadgen's default pause of 0.3 to 1.5 s between turns applies.
export const rtxAgentLoad = { turns: 8, newTokens: 1500, outTokens: 150, peakTokens: 12600, pauseS: [0.3, 1.5] };

// KV pool of each model on vLLM, pinned, in tokens (REPORT, "gpt-oss-20b on the same card").
export const rtxModelPools = { qwen: 246094, oss: 246214 };
// The same comparison: share of input served from cache at 8 agents, % (REPORT, "gpt-oss-20b on the same card"), and
// KV cache per token as each model stored it, KiB: Qwen3.8 at int4 (FINDINGS.md, "KV cache per token"), gpt-oss-20b
// at bf16 (REPORT, "KV per token (bf16, from configs)").
export const rtxModelCache8 = { qwen: 69, oss: 79 };
export const rtxModelKvKiB = { qwen: 16, oss: 24 };

// Time to first token per agent turn, seconds, [p50, p90], in rtxEngines order.
export const rtxAgentWait: { agents: number; waits: [number, number][] }[] = [
  {
    agents: 1,
    waits: [
      [1.0, 1.1],
      [0.8, 1.0],
      [0.6, 0.7],
      [0.7, 0.9],
      [0.8, 0.9],
    ],
  },
  {
    agents: 4,
    waits: [
      [6.4, 13.4],
      [6.0, 7.9],
      [1.7, 5.6],
      [1.9, 2.8],
      [2.3, 3.5],
    ],
  },
  {
    agents: 8,
    waits: [
      [22.5, 38.0],
      [10.7, 14.1],
      [18.7, 29.6],
      [7.4, 15.7],
      [4.9, 7.2],
    ],
  },
];

// A 1k prompt and 256 tokens out, in rtxEngines order: tok/s per user, total tok/s, seconds to first token.
export const rtxDecode: { users: number; cells: [number, number, number][] }[] = [
  {
    users: 1,
    cells: [
      [102.2, 78, 0.8],
      [46.7, 42, 0.6],
      [53.5, 50, 0.3],
      [53.7, 50, 0.3],
      [52.5, 49, 0.3],
    ],
  },
  {
    users: 4,
    cells: [
      [101.8, 78, 10.5],
      [36.5, 109, 2.5],
      [45.1, 116, 1.1],
      [48.5, 156, 1.3],
      [45.9, 152, 1.2],
    ],
  },
  {
    users: 8,
    cells: [
      [102.6, 78, 23.3],
      [23.1, 142, 3.4],
      [47.8, 121, 10.4],
      [41.8, 255, 1.8],
      [36.7, 248, 1.3],
    ],
  },
  {
    users: 16,
    cells: [
      [102.4, 78, 49.4],
      [22.0, 141, 16.8],
      [46.0, 122, 26.1],
      [28.9, 368, 2.2],
      [26.5, 357, 1.8],
    ],
  },
];

// Prefill of one request, tok/s, in rtxEngines order. Ollama's 32k cell is starred in the report: of its three
// prompts, the one over its 32,768-token context was silently cut to 16,386 tokens.
export const rtxPrefill: { prompt: string; rates: number[] }[] = [
  { prompt: "1k", rates: [1226, 1770, 2965, 2814, 2809] },
  { prompt: "8k", rates: [2300, 2527, 2902, 2888, 2492] },
  // FINDINGS.md prefill table, 16k column: ollama/p4, llamacpp/q4kxl, sglang/int4, vllm/int4, vllm/int4-kv4-pin-h2.
  { prompt: "16k", rates: [2297, 2538, 2800, 2784, 2199] },
  { prompt: "32k", rates: [2263, 2434, 2588, 2568, 1768] },
];

// The recommended setup, vLLM int4 pinned, as agents are added.
export const rtxCapacity = [
  { agents: 1, p50: 0.8, p90: 0.9, perUser: 50.1, cached: 77, session: 36 },
  { agents: 2, p50: 1.3, p90: 1.5, perUser: 45.9, cached: 76, session: 44 },
  { agents: 4, p50: 2.3, p90: 3.5, perUser: 41.0, cached: 70, session: 60 },
  { agents: 8, p50: 4.9, p90: 7.2, perUser: 30.1, cached: 69, session: 91 },
  { agents: 12, p50: 7.4, p90: 14.6, perUser: 20.6, cached: 54, session: 160 },
  { agents: 16, p50: 16.5, p90: 29.6, perUser: 6.4, cached: 11, session: 355 },
];

// vLLM cache pools. Twelve agents did not run on the first.
export const rtxPools = [
  { name: "fp8, 0.95, host 1", pool: 84898, at8: 7.4, at12: null, cached12: null },
  { name: "int4, 0.97, host 1", pool: 180558, at8: 5.0, at12: [11.7, 29.9], cached12: 12 },
  { name: "int4, pinned 4.5 GiB, host 2", pool: 246094, at8: 4.9, at12: [7.4, 14.6], cached12: 54 },
  { name: "int4, 0.97, host 2", pool: 298255, at8: 5.1, at12: [6.7, 11.1], cached12: 69 },
];

export const rtxModels = [
  { label: "Agent turn wait at 8 agents", detail: "Median. Shorter is better", qwen: 4.9, oss: 0.26, unit: "s" },
  { label: "Agent turn wait at 16 agents", detail: "Median. Shorter is better", qwen: 16.5, oss: 0.88, unit: "s" },
  { label: "Prefill, 16k tokens", detail: "tok/s. Longer is better", qwen: 2199, oss: 13196, unit: "" },
  { label: "Decode, 1 user", detail: "tok/s. Longer is better", qwen: 52.5, oss: 197.6, unit: "" },
  { label: "Decode, 16 at once", detail: "Total tok/s. Longer is better", qwen: 357, oss: 1019, unit: "" },
];

export const rtxOssEngines = [
  ["Prefill 1k, 8k and 32k, tok/s", "15,624, 15,510, 10,069", "7,274, 11,198, 10,526", "5,958, 10,205, 9,977", "2,642, 4,949, 4,938"],
  ["Decode, 1 user, tok/s", "197.6", "242.6", "191.8", "24.3"],
  ["16 at once: per user, total, first token", "74.7, 1,019, 0.6 s", "77.4, 484, 5.1 s", "100.6, 336, 9.2 s", "8.0, 118, 2.9 s"],
  ["Agent turn wait p50 and p90, 1 agent", "0.14 and 0.15 s", "0.21 and 0.22 s", "0.25 and 0.31 s", "0.46 and 0.48 s"],
  ["Agent turn wait p50 and p90, 8 agents", "0.26 and 0.48 s", "1.64 and 3.10 s", "1.40 and 2.02 s", "1.06 and 1.50 s"],
  ["Errors", "0", "0", "0", "0"],
];

export const rtxMtp = [
  { label: "Decode, 1 user", detail: "tok/s. Longer is better", without: 52.5, withMtp: 82.3, unit: "" },
  { label: "Session time, 1 agent", detail: "Shorter is better", without: 36, withMtp: 37, unit: " s" },
  { label: "Session time, 8 agents", detail: "Shorter is better", without: 101, withMtp: 236, unit: " s" },
  { label: "First token, 16 at once", detail: "Shorter is better", without: 1.8, withMtp: 6.7, unit: " s" },
  { label: "Input served from cache, 1 agent", detail: "Longer is better", without: 77, withMtp: 51, unit: "%" },
  // FINDINGS.md agent table, 8 agents: vllm/int4-kv4 63%, vllm/int4-kv4-mtp 0%.
  { label: "Input served from cache, 8 agents", detail: "Longer is better", without: 63, withMtp: 0, unit: "%" },
];

// Share of a ~12k-token context still cached after each idle gap. Null where the gap was not run.
export const rtxIdle = [
  ["5 s", "93%", "93%", "93%"],
  ["30 s", "not run", "94%", "0%"],
  ["1 min", "94%", "97%", "0%"],
  ["2 min", "not run", "0%", "0%"],
  ["4 min", "not run", "0%", "0%"],
  ["5 min", "97%", "not run", "not run"],
  ["8 min", "not run", "invalid", "0%"],
  ["15 min", "88%", "not run", "not run"],
];

export const rtxPi = [
  ["vLLM int4, host 1", "off", "1, 4 and 8", "13 of 13", "24.1, 26.0 and 88.4 s"],
  ["vLLM int4, host 1", "medium", "1, 4 and 8", "13 of 13", "23.6, 58.5 and 70.3 s"],
  ["vLLM int4 pinned, host 2", "medium", "8", "8 of 8", "96.1 s"],
];
