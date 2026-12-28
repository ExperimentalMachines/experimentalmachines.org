// The 8-bit KV cache inside the apps: what each figure on /experiments/kv-cache-apps/ reads, derived from
// lib/kv-apps-data.ts (generated from the phone's raw records by scripts/build-kv-apps-data.mjs). Nothing here is typed
// in by hand except the links. a is always the 32-bit cache and b the 8-bit one.

import { kvApps } from "@/lib/kv-apps-data";
import { gb, kv } from "@/lib/kv-cache";

export { kvApps };

export const appLinks = {
  data: "https://github.com/ExperimentalMachines/experimentalmachines.org/blob/main/lib/kv-apps-data.ts",
  int8Cache: "https://github.com/pytorch/executorch/blob/v1.6.0/examples/models/llama/source_transformation/custom_kv_cache.py",
  execuserve: "https://github.com/ExperimentalMachines/execuserve",
  openweights: "https://github.com/ExperimentalMachines/openweights",
  // q8kv finds every model's 8-bit-cache files, this study's four included; f32kv finds only this study's 32-bit ones.
  // The Hub's search matches whole name parts, so one link cannot find both sets.
  files8: "https://huggingface.co/models?author=experimentalmachines&search=q8kv",
  files32: "https://huggingface.co/models?author=experimentalmachines&search=f32kv",
  // The load check counts an 8-bit cache at its own size from 0.1.4 on.
  loadCheck: "https://github.com/ExperimentalMachines/execuserve/pull/6",
  gsm8k: "https://huggingface.co/datasets/openai/gsm8k",
  ifeval: "https://huggingface.co/datasets/google/IFEval",
  bfcl: "https://gorilla.cs.berkeley.edu/leaderboard.html",
  // The commit of 0.1.2, the version measured; a conversation is kept only when a reply ends by itself.
  engine: "https://github.com/ExperimentalMachines/execuserve/blob/939ea4f/shared/engine/src/commonMain/kotlin/org/experimentalmachines/execuserve/engine/Engine.kt#L739",
};

export const MODELS = ["Llama 3.2 1B", "LFM2.5 1.2B", "Qwen3 1.7B", "Gemma 3 1B"] as const;
export const WINDOWS = ["2k", "4k", "8k", "16k", "32k"] as const;
export type Pair = { a: number | null; b: number | null; x: number | null; low: number | null; high: number | null; n: number };

const span = (xs: number[]) => [Math.min(...xs), Math.max(...xs)] as const;
export const cell = (model: string, window: string) => kvApps.cells.find((c) => c.model === model && c.window === window)!;
export const byModel = MODELS.map((model) => ({ model, cells: WINDOWS.map((w) => cell(model, w)) }));
// The cells with both caches: all but Qwen3 at 32k.
export const paired = kvApps.cells.filter((c) => c.write.x !== null);
const at = (windows: string[]) => paired.filter((c) => windows.includes(c.window));

export const writeAll = span(paired.map((c) => c.write.x!));
export const writeSpan = (window: string) => span(at([window]).map((c) => c.write.x!));
export const readSpan = (...windows: string[]) => span(at(windows).map((c) => c.read.x!));
// Minutes the 8-bit cache takes to read a prompt that fills a window, fastest and slowest model.
export const readMinutes = (window: string) => span(kvApps.cells.filter((c) => c.window === window).map((c) => c.readS.b! / 60));
export const minutesOf = (model: string, window: string) => cell(model, window).readS.b! / 60;

// How far OpenWeights' speed-up sits from ExecuServe's, in the same cell, up to a 4k window and above it.
const appGap = (windows: string[]) => Math.max(...at(windows).map((c) => Math.abs(c.ow.write.x! - c.write.x!)));
// Rounded up, so that "within" stays true.
export const appGapShort = Math.ceil(100 * appGap(["2k", "4k"])) / 100;
export const owSpan = (...windows: string[]) => span(at(windows).map((c) => c.ow.write.x!));

// Memory in GB with two decimals, and the saving from the shown values so the page's arithmetic adds up.
export const gb2 = (mib: number) => gb(mib).toFixed(2);
export const savedGB = (a: number, b: number) => Number(gb2(a)) - Number(gb2(b));
export const savedMost = Math.max(...paired.map((c) => savedGB(c.ow.rss.a!, c.ow.rss.b!)));

// The same 8k window in the first study (its harness on a Snapdragon phone, 7.9k tokens in) and in ExecuServe here.
export const firstStudy = MODELS.map((model) => {
  const d = kv.cpu.speed.find((s) => s.model === model && s.window === "8k")!.decode.find((x) => x.depth === 7900)!;
  return { model, a: d.b / d.a, b: cell(model, "8k").write.x! };
});
export const firstStudySpan = span(firstStudy.map((r) => r.a));

export const recallTotal = {
  of: paired.reduce((s, c) => s + c.recall.of, 0),
  a: paired.reduce((s, c) => s + c.recall.a!, 0),
  b: paired.reduce((s, c) => s + c.recall.b!, 0),
};
export const recallSameInBoth = kvApps.cells.every((c) => c.recall.a === c.ow.recall.a && c.recall.b === c.ow.recall.b);

const middle = (xs: number[]) => [...xs].sort((p, q) => p - q)[Math.floor(xs.length / 2)];
type Side = { firstS: number; next: { s: number; reused: boolean }[]; right: number };
// The usual follow-up: the median of those that reused the cache.
export const followUp = (s: Side) => middle(s.next.filter((n) => n.reused).map((n) => n.s));
const sides = kvApps.chats.flatMap((c) => [c.a, c.b].filter((s): s is Side => s !== null));
export const followUps = {
    of8: kvApps.chats.length * 3,
  reread: sides.flatMap((s) => s.next).filter((n) => !n.reused).length,
  rereadSpan: span(sides.flatMap((s) => s.next).filter((n) => !n.reused).map((n) => n.s)),
    span8: span(kvApps.chats.map((c) => followUp(c.b as Side))),
  span32: span(kvApps.chats.filter((c) => c.a).map((c) => followUp(c.a as Side))),
};
// Answers right in the conversations, over the windows both caches finished.
const bothChats = kvApps.chats.filter((c) => c.a);
const chatRight = (side: "a" | "b", model?: string) => bothChats.filter((c) => !model || c.model === model).reduce((s, c) => s + c[side]!.right, 0);
export const chatTotal = { of: bothChats.length * 4, a: chatRight("a"), b: chatRight("b"), gemmaOf: bothChats.filter((c) => c.model === "Gemma 3 1B").length * 4, gemmaA: chatRight("a", "Gemma 3 1B"), gemmaB: chatRight("b", "Gemma 3 1B") };

export const qwenLong = kvApps.qwenRecall.find((q) => q.window === "16k")!;
export const qwenLonger = kvApps.qwenRecall.find((q) => q.window === "32k")!;
export const question = (model: string) => kvApps.questions.find((q) => q.model === model)!;

const kills = kvApps.qwen32k.kills;
export const killed = { count: kills.length, span: span(kills.map((k) => gb(k.mib))), execuserve: kills.find((k) => k.app === "ExecuServe")! };

const sum = (side: "a" | "b", k: "right" | "of") => kvApps.benchmarks.reduce((s, m) => s + Object.values(m[side]).reduce((t, v) => t + v[k], 0), 0);
export const benchTotal = { a: sum("a", "right"), b: sum("b", "right"), of: sum("a", "of") };

// The cover: what Qwen3 held in ExecuServe at a 32k window with each cache, both by Android's own count of the app.
export const appsCover = { a: gb(killed.execuserve.mib), b: gb(kvApps.qwen32k.finished.execuserve.mib) };
