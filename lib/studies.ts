// Every research post, newest first, for /experiments and the homepage. Each cover shows the post's own
// finding over a small chart of its own numbers, because a passive reader decides from the picture and a
// title alone reads as plain text. The hooks and charts are computed from each study's data module, so a
// cover cannot drift from the page it opens.

import { ggufRecommended, ggufRows } from "@/lib/gguf";
import { copilotCells, gpuKv, laptopGemma, phoneMatmul, rtxCapacity } from "@/lib/hardware-studies";
import { serving } from "@/lib/neuron";
import { latencyModels } from "@/lib/openweights-latency";
import { rerunsCaps } from "@/lib/openweights-reruns";
import { windowCells } from "@/lib/openweights-window";
import { threadMatrix } from "@/lib/decode-stall-data";
import { pdModels, pdStall, ranked } from "@/lib/prefill-decode";
import { mtkModels, mtkRun, promptShares, rateRatio, ratioText, sdModels, sdShared, sdTwins } from "@/lib/prefill-decode-mtk";
import { appsCover } from "@/lib/kv-apps";
import { coverBars, coverTop } from "@/lib/kv-cache";
import { change, models as quantModels, sizes } from "@/lib/quant";

export type Viz =
  | { kind: "grid"; cols: number; cells: { level: number; on?: boolean }[] }
  | { kind: "bars"; rows: { label: string; value: number; shown: string; on?: boolean }[] }
  | { kind: "columns"; groups: { value: number; on?: boolean }[][] }
  // What a talk covers, for one whose abstract names its workloads and publishes no number.
  | { kind: "chips"; items: string[] };

export type Study = {
  href: string;
  title: string;
  date: string;
  project: "OpenWeights" | "ASICs" | "GGUF" | "Hardware";
  line: string;
  hook: string;
  hookLabel: string;
  viz: Viz;
  // The rest are for a conference talk: the conference, the line a card shows in place of project and
  // date, who gives it, and the title as the conference lists it when that is too long for a card.
  eyebrow?: string;
  meta?: string;
  speakers?: string[];
  fullTitle?: string;
  // Who wrote a research post, by their name in the team list, so a card and its page show the same people.
  authors?: string[];
};

// Prefill and decode: which pairing won, one model's nine cells drawn as its matrix.
const qwen = pdModels.find((m) => m.name === "Qwen3 1.7B" && m.quant === "Q8_0")!;
const qwenRank = ranked(qwen);
const [fastest, slowest] = [qwenRank[0].cell.seconds, qwenRank.at(-1)!.cell.seconds];
const npuWins = pdModels.filter((m) => ranked(m)[0].prefill === "NPU").length;

// Prefill and decode, Dimensity 9300+ against Snapdragon 8 Gen 3: each NPU's prompt rate against its own CPU's,
// over the models both devices ran, on the same turns (the S24's rows and the tablet's rebuilt on its turns).
// Only models with an NPU figure on both devices, the S24 on the pairings the tablet ran (sdShared), so
// both medians cover the same models and work (Codex fairness review, final round).
const shared = sdModels.flatMap((_, i) => {
  const s = sdShared[i];
  const t = sdTwins[i];
  return s && t && rateRatio(s.prefill, 2, 0) !== null && rateRatio(t.prefill, 2, 0) !== null ? [{ s, t }] : [];
});
const sdNpu = shared.flatMap(({ s }) => rateRatio(s.prefill, 2, 0) ?? []);
// The median of each device's ratios across the shared models, the same statistic for both.
const mid = (xs: number[]) => {
  const v = [...xs].sort((a, b) => a - b);
  return v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2;
};
const mtkNpu = shared.length ? shared.flatMap(({ t }) => rateRatio(t.prefill, 2, 0) ?? []) : mtkModels.flatMap((m) => rateRatio(m.prefill, 2, 0) ?? []);

// Decode stall: the app's engine in a hard throttle, by decode threads, with the count that keeps running lit. From
// phone A's thread test (r49, medians of three), the same run as the post's first finding and thread figure.
const stallDecode = (n: number) => threadMatrix.find((r) => r.threads === n)!.decode;
const appThreads = stallDecode(pdStall.app.normal);
const tokRate = (x: number) => (x < 0.1 ? x.toFixed(3) : x.toFixed(2));

// Latency: every model and chip pair, lit where ExecuTorch reached the first token sooner.
const firstToken = latencyModels.flatMap((m) => m.et.map((p, i) => p.ttft < m.llama[i].ttft));

// Reruns: each cell's IFEval grade at the old and the new reply cap, and the median gain between them.
const grade = (s: string) => parseInt(s, 10);
const ifevalShort = rerunsCaps.map((r) => grade(r.ifeval_640));
const ifevalLong = rerunsCaps.map((r) => grade(r.ifeval_2048));
const gains = rerunsCaps.map((r) => grade(r.ifeval_2048) / grade(r.ifeval_640)).sort((a, b) => a - b);
const ifevalGain = (gains[Math.floor((gains.length - 1) / 2)] + gains[Math.ceil((gains.length - 1) / 2)]) / 2;

// Window: resident memory right after load. The Dimensity 9500s (the 12 GB POCO) ran both windows of both
// models; Qwen3 at 32k is shown there and on the 16 GB Pixel (Tensor G5), the one phone that let it finish,
// because the 12 GB phones' readings fall short of what its 32k window reserves.
const resident = (model: string, window: string, phone = "D9500s") => {
  const cell = windowCells.find((c) => c.model === model && c.window === window && c.phone.startsWith(phone) && c.rss_load !== "-")!;
  return parseInt(cell.rss_load, 10);
};
const gb = (mb: number) => `${(mb / 1000).toFixed(1)} GB`;
const memory = [
  { label: "LFM2.5 1.2B, 32k", value: resident("LFM2.5-1.2B-Instruct-8da4w", "32k") },
  { label: "Qwen3 1.7B, 2k", value: resident("Qwen3-1.7B-8da4w", "2k") },
  { label: "Qwen3 32k POCO", value: resident("Qwen3-1.7B-8da4w", "32k") },
  { label: "Qwen3 32k Pixel", value: resident("Qwen3-1.7B-8da4w", "32k", "Tensor G5"), on: true },
];

// A100: every format's file size, smallest first, with the one that passes the quality gate lit.
const bySize = [...ggufRows].sort((a, b) => a.bytes - b.bytes);

// Trainium and Inferentia: Inferentia2's time per token as the streams rise, against its throughput growing.
const flat = serving.inf2Tpot;
const streams = (i: number) => `${serving.concurrency[i]} stream${i ? "s" : ""}`;
const growth = serving.inf2[flat.length - 1]! / serving.inf2[0]!;

// Local Copilot: tasks finished, out of the same 24, for the configurations the study compares first.
const copilotCell = (name: string) => copilotCells.find((c) => c.name === name)!;
const finished = (name: string) => Math.round((copilotCell(name).passed / 24) * 100);
const copilotBars = [
  { label: "Pro+, Auto", name: "Copilot Pro+, Auto" },
  { label: "Gemma 4, 4090", name: "Gemma 4 on the RTX 4090" },
  { label: "Qwen3.6, 4090", name: "Qwen3.6 on the RTX 4090", on: true },
];

const thousands = (x: number) => Math.round(x).toLocaleString("en-US");

// One RTX 4090: the wait per turn as agents are added, with the load the study calls comfortable lit.
const agentsOk = rtxCapacity.find((r) => r.agents === 8)!;

export const studies: Study[] = [
  {
    href: "/experiments/kv-cache-apps/",
    authors: ["Alpha Romer Coma"],
    title: "The 8-bit KV cache in two Android apps",
    date: "19 to 26 December 2026",
    project: "OpenWeights",
    line: "Does an 8-bit cache make a chat model faster inside real apps, and does the model still find what it read?",
    // What Qwen3 held in ExecuServe at a 32k window with each cache, by Android's own count of the app.
    hook: `${appsCover.b.toFixed(1)} GB`,
    hookLabel: "of memory for Qwen3 1.7B at a 32k window with an 8-bit cache. With a 32-bit one, Android closed the app",
    viz: {
      kind: "bars",
      rows: [
        { label: "32-bit cache", value: appsCover.a, shown: `${appsCover.a.toFixed(1)} GB, killed` },
        { label: "8-bit cache", value: appsCover.b, shown: `${appsCover.b.toFixed(1)} GB`, on: true },
      ],
    },
  },
  {
    href: "/experiments/rtn-gptq-awq/",
    authors: ["Alpha Romer Coma"],
    title: "Rounding a model to 4 bits: RTN, GPTQ and AWQ",
    date: "19 to 22 November 2026",
    project: "OpenWeights",
    line: "ExecuPack turns open models into files the OpenWeights app runs on a phone, with the weights stored in 4 bits. The same three models and file format, four ways to choose those 4-bit values: plain rounding (RTN), GPTQ, AWQ, and AWQ followed by GPTQ. Which keeps a model closest to the original?",
    // How much closer AWQ kept each model to the original than GPTQ did, reading long text (KL divergence, pooled).
    hook: sizes(quantModels.flatMap((m) => (change(m, "awq", "books") ? [change(m, "awq", "books")![0]] : []))),
    hookLabel: "closer to the original model with AWQ than with GPTQ, reading long text",
    viz: {
      kind: "bars",
      rows: quantModels.map((m) => {
        const c = change(m, "awq", "books")?.[0] ?? 0;
        return { label: m.name, value: Math.abs(c), shown: `${Math.round(100 * Math.abs(c))}% closer`, on: c < 0 };
      }),
    },
  },
  {
    href: "/experiments/kv-cache/",
    authors: ["Alpha Romer Coma"],
    title: "Shrinking the KV cache on a phone",
    date: "20 and 21 November 2026",
    project: "OpenWeights",
    line: "A model keeps a running memory of the conversation, the KV cache, and reads all of it to write each new token. Stored in 8 bits instead of 32 on a phone's CPU, or in 16 on its GPU, where the arithmetic drops to 16 bits too: how much faster and smaller it gets, and what it does to the answers. Four models, with windows (the most text a file can hold) of 2k to 32k tokens.",
    hook: `${coverTop.x.toFixed(1)}×`,
    hookLabel: `faster writing 7.9k tokens into a text: ${coverTop.model} on a phone's CPU with an 8-bit cache instead of 32-bit`,
    viz: {
      kind: "bars",
      rows: coverBars.map((b) => ({ label: b.model, value: b.x, shown: `${b.x.toFixed(1)}×`, on: b === coverTop })),
    },
  },
  {
    href: "/experiments/dimensity-9300-snapdragon-8-gen-3/",
    authors: ["Alpha Romer Coma"],
    title: "Prefill and decode on Dimensity 9300+ and Snapdragon 8 Gen 3",
    date: "15 to 17 November 2026",
    project: "OpenWeights",
    // Names the tablet and the phone, and how often each cooled in time, where the claims start (owner review,
    // 2026-11-22: the heat and the form factor had been left to the limits).
    line: `A Galaxy Tab S10+ tablet (Dimensity 9300+) and a Galaxy S24 Ultra phone (Snapdragon 8 Gen 3), on the same models and turns: which processor, the CPU, the GPU or the NPU (the chip built for AI), should read the prompt (prefill) and which should write the reply (decode). Each run first waited up to ${mtkRun.gate.maxS / 60} minutes for the device to cool, which the tablet managed far more often than the phone.`,
    hook: sdNpu.length ? `${ratioText(mid(sdNpu))}× against ${ratioText(mid(mtkNpu))}×` : `${ratioText(mid(mtkNpu))}×`,
    hookLabel: `NPU against CPU at reading prompts, median across models, Snapdragon then MediaTek; prompts took ${Math.round(Math.min(...promptShares))} to ${Math.round(Math.max(...promptShares))}% of the time`,
    viz: {
      kind: "bars",
      rows: [
        ...(sdNpu.length ? [{ label: "Snapdragon", value: mid(sdNpu), shown: `${ratioText(mid(sdNpu))}×`, on: true }] : []),
        { label: "Dimensity", value: mid(mtkNpu), shown: `${ratioText(mid(mtkNpu))}×` },
      ],
    },
  },
  {
    href: "/experiments/decode-stall/",
    authors: ["Alpha Romer Coma"],
    title: "Why CPU decode stalls when a phone throttles",
    date: "3 to 11 November 2026",
    project: "OpenWeights",
    line: "When a Snapdragon 8 Elite Gen 5 phone overheats, it stops using six of its eight cores, and llama.cpp, the engine that runs the model, nearly stops writing the reply if it uses more than two threads. Why, the fix the OpenWeights app now carries, and whether ordinary chat gets that hot.",
    hook: `${((100 * appThreads.paused!) / appThreads.normal!).toFixed(1)}%`,
    hookLabel: `of its writing speed left: the app's engine at ${pdStall.app.normal} threads, with six of its eight cores taken out of use by hand`,
    viz: {
      kind: "bars",
      rows: [2, 3, 4, 6].map((n) => ({ label: `${n} threads`, value: stallDecode(n).paused!, shown: `${tokRate(stallDecode(n).paused!)} tok/s`, on: n === 2 })),
    },
  },
  {
    href: "/experiments/prefill-decode/",
    authors: ["Alpha Romer Coma"],
    title: "Prefill and decode on CPU, GPU and NPU",
    date: "2 to 10 November 2026",
    project: "OpenWeights",
    line: "A model reads the prompt (prefill), then writes the reply a token at a time (decode). Eight models, one of them in two formats, on a Snapdragon 8 Elite Gen 5, with each phase on the CPU, the GPU or the NPU, the part of the chip built for AI.",
    hook: `${npuWins} of ${pdModels.length}`,
    hookLabel: "were fastest with NPU prefill: eight models, Qwen3 1.7B in two formats",
    viz: {
      kind: "grid",
      cols: 3,
      cells: qwen.cells.flat().map((c) => ({ level: (slowest - c.seconds) / (slowest - fastest), on: c.seconds === fastest })),
    },
  },
  {
    href: "/experiments/local-copilot/",
    authors: ["Alpha Romer Coma"],
    title: "When is local Copilot worth it?",
    date: "October 2026",
    project: "GGUF",
    line: "The same Copilot CLI agent on the same real coding tasks: downloadable models on a rented RTX 4090 reached over the network and on a MacBook Air M5, against hosted Copilot.",
    hook: `${finished("Qwen3.6 on the RTX 4090")}%`,
    hookLabel: `of 24 real tasks with Qwen3.6 on a rented RTX 4090, against ${finished("Copilot Pro+, Auto")}% on Copilot Pro+ Auto`,
    viz: {
      kind: "bars",
      rows: copilotBars.map((b) => ({ label: b.label, value: finished(b.name), shown: `${finished(b.name)}%`, on: b.on })),
    },
  },
  {
    href: "/experiments/one-rtx-4090/",
    authors: ["Alpha Romer Coma"],
    title: "How many coding agents can one RTX 4090 serve?",
    date: "23 and 24 September 2026",
    project: "Hardware",
    line: "Qwen3.8-27B on one rented RTX 4090, through five engine setups, rising load and real coding agents.",
    hook: `${agentsOk.agents} agents`,
    hookLabel: `in a simulated coding workload, at a ${agentsOk.p50} s wait per turn on vLLM with no errors. At 16, waits reach ${rtxCapacity.at(-1)!.p50} s`,
    viz: { kind: "columns", groups: rtxCapacity.map((r) => [{ value: r.p50, on: r === agentsOk }]) },
  },
  {
    href: "/experiments/a100-quantization/",
    authors: ["Arjhine Ty"],
    title: "A 2B model in ten GGUF formats on one A100",
    date: "12 September 2026",
    project: "GGUF",
    line: "Qwen3.5-2B, trained to call tools, saved as ten GGUF files, unquantized BF16 and nine compressed formats: how big and fast each is, how many of its tool-use decisions each keeps, and how much a change of engine and GPU moves the same decisions.",
    // A size, like every other card's quantity, and the file it belongs to in the label. The bars are the ten file sizes.
    hook: `${bySize.find((r) => r.format === ggufRecommended)!.gib.toFixed(2)} GiB`,
    hookLabel: `${ggufRecommended}, the smallest of ten GGUF files to pass OpenGrad's tool-use gate`,
    viz: { kind: "columns", groups: bySize.map((r) => [{ value: r.gib, on: r.format === ggufRecommended }]) },
  },
  {
    href: "/experiments/window/",
    authors: ["Alpha Romer Coma"],
    title: "Does the exported window matter?",
    date: "7 September 2026",
    project: "OpenWeights",
    line: "A compiled model fixes its context window, how much text it can hold at once, when it is exported, and reserves memory for all of it. Does a larger window also change the answers or the speed? A small matrix, run to decide whether a full sweep was worth it.",
    hook: gb(memory[3].value),
    hookLabel: "of memory for Qwen3 1.7B at a 32k window before the first prompt, on the 16 GB Pixel; the 12 GB phones stopped it",
    viz: { kind: "bars", rows: memory.map((m) => ({ ...m, shown: gb(m.value) })) },
  },
  {
    href: "/experiments/reruns/",
    authors: ["Alpha Romer Coma"],
    title: "A 640-token reply cap was cutting off the LFM2.5 2.6B",
    date: "7 September 2026",
    project: "OpenWeights",
    line: "The model reasons before it answers, so a 640-token cap cut it off. Raising only the cap lifted its scores on every phone. The same day's reruns also tested repeats of one file and a run that had died.",
    hook: `About ${Math.round(ifevalGain)}×`,
    hookLabel: `the median score on IFEval, an instruction-following test, once the reply cap rose to 2048 tokens: ${Math.min(...ifevalLong)} to ${Math.max(...ifevalLong)} of 30, up from ${Math.min(...ifevalShort)} to ${Math.max(...ifevalShort)}`,
    viz: { kind: "columns", groups: rerunsCaps.map((r) => [{ value: grade(r.ifeval_640) }, { value: grade(r.ifeval_2048), on: true }]) },
  },
  {
    href: "/experiments/latency/",
    authors: ["Alpha Romer Coma"],
    title: "Five chips, two runtimes",
    date: "3 and 4 September 2026",
    project: "OpenWeights",
    line: "How fast five small models answer on five phone chips, in llama.cpp and in ExecuTorch.",
    hook: `${firstToken.filter(Boolean).length} of ${firstToken.length}`,
    hookLabel: "model and chip pairs where ExecuTorch beat llama.cpp at prompt reading",
    viz: { kind: "grid", cols: latencyModels[0].et.length, cells: firstToken.map((on) => ({ level: on ? 1 : 0, on })) },
  },
  {
    href: "/experiments/trainium-inferentia/",
    authors: ["Alpha Romer Coma"],
    title: "Llama 3.1 8B on AWS Trainium and Inferentia",
    date: "July and August 2026",
    project: "ASICs",
    line: "Amazon's own AI chips: a fine-tune on Trainium, served on Inferentia2, set against AMD and NVIDIA GPUs from a separate study.",
    hook: `${Math.round(Math.min(...flat))} to ${Math.round(Math.max(...flat))} ms`,
    hookLabel: `per token on Inferentia2 from ${serving.concurrency[0]} to ${serving.concurrency[flat.length - 1]} streams, requests served at once, while total output grew ${Math.round(growth)}×. A GPU took ${Math.min(serving.mi300xTpot[0], serving.h200Tpot[0]).toFixed(1)} ms at one stream.`,
    viz: {
      kind: "bars",
      rows: [0, 2, 4].map((i) => ({ label: streams(i), value: flat[i], shown: `${Math.round(flat[i])} ms`, on: i === 4 })),
    },
  },
  {
    href: "/experiments/mi300x-h200/",
    authors: ["Alpha Romer Coma"],
    title: "MI300X against H200",
    date: "July 2026",
    project: "Hardware",
    line: "One AMD Instinct MI300X against one NVIDIA H200, two datacenter GPUs, serving and training language models with the same versions of vLLM, a serving engine, and PyTorch.",
    hook: `${gpuKv.advantage}×`,
    hookLabel: `the H200's room for conversation memory (the KV cache) on an MI300X with the same ${gpuKv.weightsGb} GB of weights, from ${gpuKv.memory}× the memory. Measured, the H200 is faster at most work`,
    viz: {
      kind: "bars",
      rows: [
        { label: "MI300X", value: gpuKv.mi300x.gib, shown: `${gpuKv.mi300x.gib} GiB`, on: true },
        { label: "H200", value: gpuKv.h200.gib, shown: `${gpuKv.h200.gib.toFixed(2)} GiB` },
      ],
    },
  },
  {
    href: "/experiments/m5-x2-elite/",
    authors: ["Alpha Romer Coma"],
    title: "Apple M5 against Snapdragon X2 Elite",
    date: "27 July 2026",
    project: "Hardware",
    line: "A MacBook Air against a Qualcomm reference board on AI work: CPU, GPU and NPU, inference and training, with the same llama.cpp release and byte-identical weights.",
    hook: `${(laptopGemma.m5Gpu / laptopGemma.x2Gpu).toFixed(1)}×`,
    hookLabel: `the X2 Elite's GPU speed at reading the prompt, on the M5 with Gemma 3 1B. On the CPU, the X2 Elite leads by ${(laptopGemma.x2Cpu / laptopGemma.m5Cpu).toFixed(1)}×`,
    viz: {
      kind: "bars",
      rows: [
        { label: "M5 GPU", value: laptopGemma.m5Gpu, shown: `${thousands(laptopGemma.m5Gpu)} tok/s`, on: true },
        { label: "X2 Elite GPU", value: laptopGemma.x2Gpu, shown: `${thousands(laptopGemma.x2Gpu)} tok/s` },
      ],
    },
  },
  {
    href: "/experiments/8-elite-dimensity/",
    authors: ["Alpha Romer Coma"],
    title: "Snapdragon 8 Elite against Dimensity 9500s",
    date: "13 and 27 July 2026",
    project: "Hardware",
    line: "What an ordinary app, with no control over the whole phone and no chipmaker's private tools, can do for AI on two flagship phone chips: the CPU, the GPU, the NPU (the chip built for AI) and training on the phone.",
    hook: `About ${Math.round(phoneMatmul.elite / phoneMatmul.dimensity)}×`,
    hookLabel: "faster GPU matrix maths on a Snapdragon 8 Elite, through OpenCL, than on a Dimensity 9500s, through Vulkan",
    viz: {
      kind: "bars",
      rows: [
        { label: "8 Elite", value: phoneMatmul.elite, shown: `${phoneMatmul.elite} GFLOP/s`, on: true },
        { label: "Dimensity 9500s", value: phoneMatmul.dimensity, shown: `${phoneMatmul.dimensity} GFLOP/s` },
      ],
    },
  },
];
