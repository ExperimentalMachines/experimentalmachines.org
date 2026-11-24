// The prefill/decode matrix on a Snapdragon 8 Elite Gen 5, for /experiments/prefill-decode.
// The cells are generated (lib/prefill-decode-data.ts, from scripts/build-prefill-decode-data.mjs).
// The facts below come from the OpenWeights report (docs/research/snapdragon-pd-matrix.md, sections
// "All nine pairings at reply length" and "Why the CPU's reply gets stuck"), its result files and logs,
// readings taken from the phone, and the llama.cpp and app code. Change them there first.

import { pdSource, type PdCell, type PdModel } from "./prefill-decode-data";

export { pdModels, pdNewTokens, pdReplyTokens, pdStuck, pdTurns, pdWarm, type PdCell, type PdModel } from "./prefill-decode-data";

const repo = "https://github.com/ExperimentalMachines/openweights";
// A preview generated from uncommitted files links to main; a published page is generated from a commit.
const ref = pdSource.commit === "worktree" ? "main" : pdSource.commit;

export const pdLinks = {
  report: `${repo}/blob/${ref}/docs/research/snapdragon-pd-matrix.md#all-nine-pairings-at-reply-length-r12-to-r16`,
  results: `${repo}/tree/${ref}/${pdSource.dir}`,
  // For /experiments/decode-stall: the report from the section where the stall is first explained, the
  // guard's source, and the MediaTek phone's result files.
  stallReport: `${repo}/blob/${ref}/docs/research/snapdragon-pd-matrix.md#why-the-cpus-reply-gets-stuck-r16`,
  guard: `${repo}/blob/${ref}/core/engine/src/main/cpp/stall_guard.h`,
  pocoResults: `${repo}/tree/${ref}/tools/snapdragon/results/2026-11-09-poco-mt6991`,
};

export const processors = ["CPU", "GPU", "NPU"] as const;
export type Processor = (typeof processors)[number];

export const pdPhone = {
  soc: "Snapdragon 8 Elite Gen 5 (SM8850)",
  dates: "2 to 10 November 2026",
  llamacpp: "b2e5e9b (release b10549)",
};

// The two kinds of phone, as read from the phones. The Snapdragon units (the report's processor table and
// its model string "Canoe QRD", docs/research/snapdragon-pd-matrix.md): CPU implementer 0x51 part 0x002,
// cpu0 to cpu5 up to 3.629 GHz and cpu6 and cpu7 up to 4.608 GHz; Adreno 840 to 1.2 GHz; Hexagon v81; the
// hard throttle's switches thermal-pause-3C and thermal-pause-C0 (masks 0x3C and 0xC0) park cores 2 to 7.
// The report's header gives their memory as 23 GB. The POCO, read over adb on 2026-11-10: model 2602BPC18G, MT6991,
// Android 16, HyperOS 3.0; cpu0 to cpu3 up to 2.40 GHz (part 0xd81, Cortex-A720), cpu4 to cpu6 up to
// 3.30 GHz (0xd82, Cortex-X4), cpu7 up to 3.73 GHz (0xd85, Cortex-X925); GLES renderer Mali-G925-Immortalis
// MC11; MemTotal 11,539,412 kB (11.0 GiB of its 12 GB).
export type PhoneSpec = {
  name: string;
  chip: string;
  used: string;
  clusters: { cores: number[]; type: string; ghz: number }[];
  parked?: number[];
  rows: [string, string][];
};
export const pdSpecs: PhoneSpec[] = [
  {
    name: "Qualcomm reference phone",
    chip: "Snapdragon 8 Elite Gen 5 (SM8850)",
    used: "Phones B, C, D and E: every Snapdragon run in this post",
    clusters: [
      { cores: [0, 1, 2, 3, 4, 5], type: "Oryon", ghz: 3.63 },
      { cores: [6, 7], type: "Oryon", ghz: 4.61 },
    ],
    parked: [2, 3, 4, 5, 6, 7],
    rows: [
      ["GPU", "Adreno 840, up to 1.2 GHz"],
      ["NPU", "Hexagon v81"],
      ["Memory", "23 GB, as the report records it"],
      ["Software", "Android 16, root shell"],
      ["Where", "Qualcomm Device Cloud's rack, on AC power"],
    ],
  },
  {
    name: "POCO X8 Pro Max",
    chip: "MediaTek Dimensity 9500s (MT6991)",
    used: "The 4 against 2 threads test and two chat sessions",
    clusters: [
      { cores: [0, 1, 2, 3], type: "Cortex-A720", ghz: 2.4 },
      { cores: [4, 5, 6], type: "Cortex-X4", ghz: 3.3 },
      { cores: [7], type: "Cortex-X925", ghz: 3.73 },
    ],
    rows: [
      ["GPU", "Mali-G925-Immortalis MC11"],
      ["Memory", "11.0 GiB visible to Android"],
      ["Software", "Android 16, HyperOS 3"],
      ["Where", "The owner's own phone, on USB power"],
    ],
  },
];

// What the benchmark and the loggers read. The cooling wait (pd_bench.cpp, cool_down and heat) reads
// the hottest cpu-0-*/cpu-1-*, gpuss-* and nsphvx-*/nsphmx-* zones, the GPU's kgsl thermal_pwrlevel and
// each CPU policy's scaling_max_freq against cpuinfo_max_freq. The XO thermistor is sys-therm-0, which
// the device tree wires to ADC channel 0x44 of the PMK8850 power-management chip, labelled
// pmk8850_xo_therm. The throttle switches are the cooling devices thermal-pause-C0, thermal-pause-3C,
// kgsl and cdsp.
export const pdSensors = [
  { sensor: "Processor temperatures", what: "The hottest of each processor's own sensors: CPU, GPU and NPU", use: "When a pairing may start" },
  { sensor: "Clock ceilings", what: "The highest clock the phone currently allows each CPU core group and the GPU", use: "Seeing the soft throttle" },
  {
    sensor: "XO thermistor",
    what: "A temperature sensor on the board, read by the phone's power-management chip and named for the crystal oscillator (XO) that clocks the chip",
    use: "It switches the hard throttle",
  },
  { sensor: "Throttle switches", what: "The phone's switches named thermal-pause-C0, thermal-pause-3C, kgsl and cdsp", use: "Seeing the hard throttle" },
];

// The cooling wait before each pairing.
export const pdGate = { limitC: 55, pollS: 5, maxS: 120 };

// Warming up and cooling down. Cool starts read 40.7 to 52.1 C when the wait passed at once (r12 to
// r16). The soft throttle first appeared 0.7 to 7.0 minutes after a cool start (r12, r13, r14, r15warm,
// r16warm), with the CPU's sensors anywhere from about 70 to 105 C at that turn. After r14 ended, the
// GPU cap was still on 1.4 minutes later and gone 8.2 minutes later (thermlog-r14, thermlog-r15), and
// r15warm's wait found full CPU ceilings 9.6 minutes after. The hard throttle: a 78 C passive trip with
// 8 C hysteresis on sys-therm-0, shared by all four switches; the 2 s log (trig-r16.txt) shows the first
// readings after each switch at 78.08 to 78.14 C and 69.73 to 69.91 C.
export const pdTrigger = { onC: 78, offC: 70 };

// What each throttle does to each processor, from matched turns on one phone. Soft: Qwen3 4B GPU ->
// CPU, the 9 turns r14 ran with nothing capped (1,200 MHz GPU, full CPU ceilings) against the same turns
// in r16 (578 MHz, 1.90 and 2.23 GHz), phone C. NPU, soft: LFM2.5 2.6B's NPU-only cell, 599.8, 601.8
// and 597.5 s in r10, r11 and r13 on phone B. Hard, NPU: analysis-r14-heat.md and analysis-r13-heat.md
// (turns at least half under cdsp above 0 against the same turn without) and Qwen3 1.7B's three GPU ->
// NPU turns in the 18:12 hard throttle (r16) against the same turns in its other NPU-decode cells.
// GPU decode, soft: r21 on phone B (2026-11-09), the same three Qwen3 4B turns with the 578 MHz cap set by
// hand (kgsl max_pwrlevel 8) after a cooling gate against six uncapped probes, 0.635 to 0.769 (r20's thermal cap on
// a hot phone gave 0.64 to 0.80 against one). CPU, soft, second figure: r25, the soft throttle's ceilings
// written to scaling_max_freq after a cooling gate, decode 0.803 to 0.828 of no ceiling set. GPU, hard: r24, the
// CPU pause switches set by hand after a cooling gate, GPU decode 0.984 to 1.002 of the same turns without (r20's
// natural pauses: 0.997 and 0.994). The GPU's allowed ceiling read 578 MHz in every 2 s sample through r20's
// natural hard throttles (trig-r20b.txt).
export const pdThrottle = {
  soft: {
    CPU: {
      what: "Clock ceilings cut about in half: 6 cores from 3.63 to 1.90 GHz, 2 cores from 4.61 to 2.23 GHz",
      seen: "Decode 21% slower (17.1 to 13.6 tok/s), steady. The same ceilings set by hand after a cooling gate left decode at 80% to 83% of its rate with no ceiling set",
    },
    GPU: {
      what: "Clock capped at 578 MHz, from 1.2 GHz",
      seen:
        "Prefill about half as fast (202 to 105 tok/s). The same cap set by hand after a cooling gate left decode at 64% to 77% of uncapped, close to what the thermal cap gave on a hot phone",
    },
    NPU: { what: "No visible limit; its clock cannot be read", seen: "No slowdown found: an NPU-only pairing repeated within 1% with the soft throttle on and off" },
  },
  hard: {
    // "seen" for the CPU is filled in on the page from the generated stuck-turn figures.
    CPU: { what: "6 of its 8 cores paused, leaving cores 0 and 1 (going by the switches' names)", seen: "" },
    GPU: {
      what: "Its cap stayed at 578 MHz",
      seen: "Little or no extra slowdown: pausing the CPU cores by hand cut GPU decode by at most 1.6% among the turn medians, and no prefill slowdown was found",
    },
    NPU: { what: "Slowed", seen: "Decode at about half to two thirds of its speed at the median, never stuck" },
  },
};

// Heat spreads across the chip: Llama 3.2 3B in r14, median of each processor's hottest sensor at the
// end of a turn. In the CPU-only cell the NPU and GPU copies of the model are loaded but idle.
export const pdSpread = { cpuOnlyNpuC: 94, npuOnlyCpuC: 95 };

// From earlier cooling-device logs (thermlog-r13 and -r14; analysis-r14-heat.md), and Qwen3 1.7B's first
// run on phone B, whose first pairing started with the GPU at full clock: on the 14 turns uncapped at
// both ends the capped CPU decoded faster in 39 of 39 matched turn pairs. Qwen3 4B's median GPU decode
// step by context length.
export const pdThermal = {
  stretchMinutes: [0.6, 13.9],
  gpuUncapped: { turns: 14, pairs: 39 },
  gpuStep4b: { before: 107, after: 430 },
};

// Why CPU decode gets stuck. From the 2 s log of the XO thermistor and the switches (trig-r16.txt) beside
// r16's turns, the 5 s affinity log, llama.cpp's CPU backend (ggml_barrier in ggml-cpu.c at the vendored
// commit), Android's thermal service and the app's ThermalPolicy.kt and ModelRuntime.kt.
export const pdStall = {
  // Llama 3.2 3B's reserved graph for one token (log-r14: "graph nodes = 874"); skipped and fused nodes
  // mean this is not an exact count of thread waits.
  graphNodes: 874,
  // A fourth phone (D, unit 4816891, r18b; trig-r18.txt) logged five hard throttles at the same switch
  // points: first readings after each switch on 78.00 to 78.20 C, after each switch off 69.69 to 69.93 C.
  phoneD: { events: 5, onC: [78.0, 78.2], offC: [69.7, 69.9] },
  // Six hard throttles the 2 s log caught on 3 November, local time, with who was decoding.
  events: [
    { on: "18:00:50", off: "18:01:51", seconds: 61, decode: "CPU", model: "Qwen3 1.7B", stuck: "18:00:50 to 18:01:51" },
    { on: "18:12:04", off: "18:13:29", seconds: 85, decode: "NPU", model: "Qwen3 1.7B", stuck: "" },
    { on: "18:51:27", off: "18:52:26", seconds: 59, decode: "CPU", model: "Qwen3 4B", stuck: "18:51:27 to 18:52:24" },
    { on: "18:55:43", off: "18:56:48", seconds: 65, decode: "CPU", model: "Qwen3 4B", stuck: "18:55:48 to 18:56:47" },
    { on: "19:00:31", off: "19:01:33", seconds: 62, decode: "CPU", model: "Qwen3 4B", stuck: "19:00:32 to 19:01:33" },
    { on: "19:05:20", off: "19:06:27", seconds: 67, decode: "CPU", model: "Qwen3 4B", stuck: "19:05:23 to 19:06:25" },
  ],
  // Android's own heat signal, the one an app reads: two readings about 20 minutes apart (17:38 and
  // 17:59 local; phone-evidence-2026-11-03.md), and this phone's skin thresholds (light 48, moderate 49,
  // severe 50, critical 60, emergency 61, shutdown 90).
  android: [
    { status: "severe", skinC: 57.8 },
    { status: "emergency", skinC: 64.1 },
  ],
  // The app's decode threads, set once before each reply: 4 here (half the cores), 3 at light or
  // moderate, 2 at severe; at critical or above it does not start the reply.
  app: { normal: 4, light: 3, severe: 2 },
};

// What came after the matrix: the stall profiled, two fixes measured, chat paced like a person, and the
// thread count. From the report's sections for r28 to r45 (docs/research/snapdragon-pd-matrix.md) and
// the result files under tools/snapdragon/results. Change them there first.
export const pdFix = {
  // r27: the app's own engine on phone E, Qwen3 4B, a 19-token prompt and 64 tokens, the pause set by
  // hand for the whole run or not at all; median decode tok/s over four runs (two with 6 threads).
  byThreads: [
    { threads: 2, normal: 22.91, paused: 10.57 },
    { threads: 3, normal: 22.53, paused: 0.51 },
    { threads: 4, normal: 23.12, paused: 0.24 },
    { threads: 6, normal: 23.25, paused: 0.083 },
  ],
  // r28: simpleperf (cpu-clock, 1 kHz) over a 6-thread decode with the pause set by hand and without.
  // The share of samples in ggml_graph_compute_thread, which holds the inlined barrier wait, and in the
  // matrix and attention kernels; cores busy on average.
  // r27: the same runs' prompt reading (the 19-token prompt), tok/s, medians of the engine's own summary over
  // four runs (two with 6 threads), from `analyze_app.py chain27.log logcat-r27.txt trig-r22.txt`. The paused
  // 6-thread runs were stopped by the watchdog before the engine printed its summary, so they have none. The
  // test reads and writes with the same count.
  promptByThreads: [
    { threads: 2, normal: 70.1, paused: 23.4 },
    { threads: 3, normal: 81.6, paused: 6.65 },
    { threads: 4, normal: 89.25, paused: 4.05 },
    { threads: 6, normal: 125.8, paused: null },
  ] as { threads: number; normal: number; paused: number | null }[],
  profile: { pausedWait: 69.6, normalWait: 8.6, pausedKernels: 29, normalKernels: 78, pausedCores: 1.83, normalCores: 3.46 },
  // r29 and r31: llama.cpp's barrier made to call sched_yield after a spin budget. Decode in tok/s on the
  // same three turns (Qwen3 4B, UltraChat-200k-2): the pause set by hand with 6 or 4 threads after
  // 10,000 spins; unpaused decode after 10,000 as a share of the stock wait's on the turns it slowed;
  // the pause after 1,000,000 spins (6 and 4 threads).
  // r23 (phone B, the same three turns): unpaused decode with 6 and with 2 threads, tok/s, the stock wait.
  yield: { paused10k: [3.0, 3.6], normal10kShare: [20, 62], paused1m: [0.6, 1.2], stockPaused2: 6.9, normal6: [18.0, 18.2], normal2: [11.2, 11.3] },
  // r34, r38 and r39 on phone D: the engine's own test, a 1,751-token prompt, up to 1,024 tokens of
  // reply, 4 threads, the pause set by hand 10 s into decode. Rates in tok/s; times in s.
  guard: {
    pausedOn: [3.21, 3.37],
    pausedOff: [0.57, 0.61],
    fellBackHeldS: [7, 19],
    fellBackShortS: [6, 14],
    returnedAfterS: [6, 14],
    firstToken4S: [101, 103],
    firstToken2S: [138, 139],
    shortPauseOn: [115.7, 118.7],
    shortPauseOff: [122.0, 124.6],
    noPause4: [10.04, 10.3],
    noPause4Guard: 10.18,
    noPause2: [8.94, 9.16],
    twoThreadsCostPct: 11,
    tryCostS: [2.6, 8.7],
    pausesSet: 14,
    pausesFailed: 1,
  },
  // r41 on the owner's MediaTek POCO X8 Pro Max (MT6991), the same prompt and length, on USB power.
  poco: { four: [6.77, 7.22], two: [4.86, 5.07], decodeCostPct: 29, prefillCostPct: 49, firstToken4S: [128, 140], firstToken2S: [249, 278] },
  // r33, r39, r37, r41 and r46: the study's conversations chatted through on one loaded engine, each reply
  // the model's own (up to 512 tokens), with a pause before each next message. Decode is the median
  // tok/s over the turns; first token the median and the longest in seconds.
  sessions: [
    { phone: "Snapdragon, phone D", pause: "30 s", turns: 29, minutes: 40.7, peak: "XO 64.2 °C", hard: "none in 1,876 samples", decode: 12.8, first: "4.8 (119.3)" },
    { phone: "Snapdragon, phone D", pause: "5 s", turns: 31, minutes: 30.4, peak: "XO 73.7 °C", hard: "none in 1,453", decode: 13.3, first: "4.8 (119.4)" },
    { phone: "Snapdragon, phone D", pause: "none", turns: 34, minutes: 30.6, peak: "XO 76.4 °C", hard: "none in 1,709, all eleven switches read", decode: 12.7, first: "4.9 (119.4)" },
    // r46 on phone A: the same session three times back to back, the first after a cooling gate.
    { phone: "Snapdragon, phone A", pause: "none, 1st of 3 back to back", turns: 34, minutes: 29.4, peak: "XO 75.4 °C", hard: "none in 1,512, all eleven read", decode: 12.9, first: "4.9 (99.9)" },
    { phone: "Snapdragon, phone A", pause: "none, 2nd of 3", turns: 34, minutes: 33.5, peak: "XO 77.6 °C", hard: "none in 1,710", decode: 11.4, first: "5.3 (119.8)" },
    { phone: "Snapdragon, phone A", pause: "none, 3rd of 3", turns: 34, minutes: 34.0, peak: "XO 77.9 °C", hard: "none in 1,737", decode: 11.2, first: "5.3 (119.8)" },
    { phone: "MediaTek POCO, charging", pause: "30 s", turns: 17, minutes: 30.9, peak: "CPU 73.8 °C", hard: "Android status 0 throughout", decode: 8.2, first: "3.2 (108.4)" },
    { phone: "MediaTek POCO, charging", pause: "none", turns: 34, minutes: 42.8, peak: "CPU 85.4 °C", hard: "Android status 0 throughout", decode: 8.1, first: "6.4 (138.2)" },
  ],
  sessionTurns: 247,
  // r19 and r22: the same greedy tokens on the same teacher-forced context, 33 turns a cell.
  agreement: { sameCount: 33, changed: 23, of: 33, firstDiverge: [13, 305] },
  // The engine's own mem lines: Qwen3 4B Q4_0 resident, 2,048 to 8,192 tokens of window, two phones.
  memoryGb: [3.0, 4.5],
  // The sixth turn of the first conversation: the cache stopped matching 550 tokens from the end.
  cacheMiss: { tokens: 550, snapdragonS: 119, pocoS: 108 },
};

// A repeat of one pairing: LFM2.5 2.6B's NPU-only cell on phone B in r10, r11 and r13, in seconds (the
// figures quoted for the NPU's soft throttle in pdThrottle's comment above; r13's is the matrix's own cell).
export const pdRepeat = { name: "LFM2.5 2.6B", quant: "Q4_0", prefill: "NPU", decode: "NPU", seconds: [599.8, 601.8, 597.5] };

// The report's other repeats on that unit ("Other cells repeated on that unit", and the r11 row of its
// reply-length table): Qwen3 1.7B Q8_0's CPU-only cell, 851.8 s in r11 and 845.1 s in r13, and its NPU-only
// cell, 528.1 s in r11 (first in its order) and 619.2 s in r13 (seventh, NPU decode slowing from the 23rd
// turn). r13's are the matrix's own cells. Seconds.
export const pdRepeatQ8 = { name: "Qwen3 1.7B", quant: "Q8_0", cpu: [851.8, 845.1], npu: [528.1, 619.2] };

// The handoff between processors, from the raw turn records (xfer_get_ms + xfer_set_ms) of the matrix's 54
// split cells (results-r12 to r16 and r18b, each model's matrix run): a cell's median per turn, the most any
// cell's handoff summed to, and that as the largest share of a cell's time.
export const pdHandoff = { medianMs: [0.6, 13.8], maxCellS: 0.57, maxSharePct: 0.12 };

// NPU decode under the hard throttle, where a log places it in a compared cell: Qwen3 1.7B Q4_0's three
// GPU -> NPU turns in the 18:12 hard throttle of 3 November (r16, trig-r16.txt; pdStall.events), and r14's
// NPU-decode turns with a paused sample in its 10 s log (analysis-r14-heat.md, "turns with a paused sample").
// The matrix's runs on phones A and B (r12, r13) ran before the logger started; r15 logged no pause.
// Keep the 2 s entry first: the page's Every number names it.
export const pdNpuHard = [
  { name: "Qwen3 1.7B", quant: "Q4_0", prefill: "GPU", decode: "NPU", turns: 3, log: "2 s" },
  { name: "Llama 3.2 3B", quant: "Q4_0", prefill: "CPU", decode: "NPU", turns: 6, log: "10 s" },
  { name: "Llama 3.2 3B", quant: "Q4_0", prefill: "GPU", decode: "NPU", turns: 3, log: "10 s" },
  { name: "Llama 3.2 3B", quant: "Q4_0", prefill: "NPU", decode: "NPU", turns: 7, log: "10 s" },
  { name: "Qwen3 4B", quant: "Q4_0", prefill: "CPU", decode: "NPU", turns: 2, log: "10 s" },
  { name: "Qwen3 4B", quant: "Q4_0", prefill: "GPU", decode: "NPU", turns: 15, log: "10 s" },
  { name: "Qwen3 4B", quant: "Q4_0", prefill: "NPU", decode: "NPU", turns: 15, log: "10 s" },
];

// Within this share of a model's fastest pairing, a pairing is called level with it: one run each cannot
// tell them apart (the findings use the same line).
export const pdTie = 0.01;

export type PdPair = { prefill: Processor; decode: Processor; cell: PdCell };

export const pairs = (m: PdModel): PdPair[] =>
  m.cells.flatMap((row, i) => row.map((cell, j) => ({ prefill: processors[i], decode: processors[j], cell })));

// Only cells that did not start cool are ranked or compared.
export const ranked = (m: PdModel) => pairs(m).filter((p) => !p.cell.coolStart).sort((a, b) => a.cell.seconds - b.cell.seconds);

export const name = (p: { prefill: string; decode: string }) => `${p.prefill} → ${p.decode}`;

// A compared pairing other than the fastest that is within pdTie of it: a tie, too close to call.
export const tied = (m: PdModel, c: PdCell) => {
  const top = ranked(m)[0].cell;
  return !c.coolStart && c !== top && c.seconds / top.seconds < 1 + pdTie;
};

// The compared cell a log places under the hard throttle during NPU decode, if any.
export const npuHard = (m: PdModel, prefill: string, decode: string) =>
  pdNpuHard.find((h) => h.name === m.name && h.quant === m.quant && h.prefill === prefill && h.decode === decode);
