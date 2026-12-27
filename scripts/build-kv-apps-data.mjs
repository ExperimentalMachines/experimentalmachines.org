// Generates lib/kv-apps-data.ts from the app study's raw records, so /experiments/kv-cache-apps/ never retypes a number.
//
//   KVSTUDY=../execupack-kvstudy/work/kvstudy node scripts/build-kv-apps-data.mjs
//
// One rule for every model and window:
//  - Writing and reading speed in ExecuServe come from the same four calls per file, the counting prompts. A ratio is
//    the median over the four prompts of 8-bit over 32-bit on the same prompt; low and high are its smallest and
//    largest pair. No call is filtered out.
//  - Writing speed is (tokens - 1) over the time after the first token. Reading speed is the tokenizer's own count of
//    the prompt over the time to read it, because both apps' own counts are estimates.
//  - Recall is the six needle prompts, graded on the reply's first line.
//  - OpenWeights ran all ten prompts per file. Its writing speed uses replies of at least 40 tokens.
//  - Memory is OpenWeights' resident memory right after the model loads (VmRSS, MiB).
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const ROOT = resolve(process.env.KVSTUDY ?? "../execupack-kvstudy/work/kvstudy");
const SHORT = join(ROOT, "phone-int8");
const LONG = join(ROOT, "phone-int8-1632k");
const APPS = join(LONG, "restored/apps");
const RAISED = join(LONG, "es-raised/harness");

const MODELS = { llama: "Llama 3.2 1B", lfm: "LFM2.5 1.2B", qwen: "Qwen3 1.7B", gemma: "Gemma 3 1B" };
const WINDOWS = [2048, 4096, 8192, 16384, 32768];
const label = (w) => `${w / 1024}k`;

const json = (f) => JSON.parse(readFileSync(f, "utf8"));
const jsonl = (f) => readFileSync(f, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
const median = (xs) => {
  const v = [...xs].sort((a, b) => a - b);
  return v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2;
};
const round = (x, d = 4) => (x === null || x === undefined ? null : Math.round(x * 10 ** d) / 10 ** d);
const must = (ok, why) => {
  if (!ok) throw new Error(why);
};

// Each prompt's true length, by the model's own tokenizer.
const tokens = {};
for (const dir of [SHORT, APPS, RAISED])
  for (const f of readdirSync(dir).filter((n) => /^(prompts|counts)-.*\.json$/.test(n))) for (const p of json(join(dir, f))) tokens[p.id] = p.text_tokens;

// ---------- ExecuServe ----------
const server = [];
for (const w of WINDOWS)
  for (const kind of ["counts", "prompts"]) server.push(...jsonl(join(w <= 8192 ? SHORT : APPS, `results-${label(w)}-${kind}.jsonl`)));
// Qwen3's 32k file, in the build with the load limit raised. The released app refused it, so the two never overlap.
server.push(...jsonl(join(RAISED, "results-counts.jsonl")), ...jsonl(join(RAISED, "results-prompts.jsonl")));
const calls = server.filter((r) => !r.error && r.valid === true && (r.arm === "twin" || r.arm === "q8"));
const callsOf = (model, window, kind, arm) => {
  const out = {};
  for (const r of calls.filter((x) => x.model === model && x.window === window && x.kind === kind && x.arm === arm)) {
    must(!out[r.prompt_id], `${r.prompt_id} ${arm}: two valid records`);
    out[r.prompt_id] = r;
  }
  return out;
};
const reading = (r) => (tokens[r.prompt_id] * 1000) / r.prefill_ms;
const pair = (a, b, f) => {
  const ids = Object.keys(b).filter((id) => a[id]);
  const xs = ids.map((id) => f(b[id]) / f(a[id]));
  const one = (o) => (Object.keys(o).length ? round(median(Object.values(o).map(f)), 5) : null);
  return { a: one(a), b: one(b), x: xs.length ? round(median(xs)) : null, low: xs.length ? round(Math.min(...xs)) : null, high: xs.length ? round(Math.max(...xs)) : null, n: xs.length };
};

// ---------- OpenWeights ----------
const engine = (model, window, arm) => {
  const dir = join(window <= 8192 ? SHORT : APPS, `ow-results/longctx-${label(window)}`);
  const files = readdirSync(dir).filter((n) => new RegExp(`^${model}-${window}-${arm}-it\\d+\\.longctx\\.json$`).test(n));
  if (!files.length) return null;
  const runs = files.map((f) => json(join(dir, f)));
  const cases = {};
  for (const run of runs) for (const c of run.cases) if (c.status === "ok" && c.cached_tokens === 0) (cases[c.id] ??= []).push(c);
  return { cases, rss: median(runs.map((r) => r.rss_mb_after_load)) };
};
const right = (reply, berth) => new RegExp(`^\\s*Berth\\s*:?\\s*${berth}\\s*\\.?\\s*$`).test((reply ?? "").trimStart().split("\n")[0]);
const enginePair = (a, b, f) => {
  const per = (arm) => Object.fromEntries(Object.entries(arm?.cases ?? {}).flatMap(([id, cs]) => (cs.map(f).filter(Boolean).length ? [[id, median(cs.map(f).filter(Boolean))]] : [])));
  const [pa, pb] = [per(a), per(b)];
  return pair(pa, pb, (x) => x);
};
const engineWrite = (c) => (c.generated_tokens >= 40 && c.decode_ms ? ((c.generated_tokens - 1) * 1000) / c.decode_ms : null);
const engineRead = (c) => (tokens[c.id] * 1000) / c.prefill_ms;
const engineRecall = (arm) => {
  if (!arm) return null;
  const needles = Object.entries(arm.cases).filter(([id]) => /-r\d+-d/.test(id));
  return { found: needles.filter(([, cs]) => right(cs[0].content, cs[0].berth)).length, of: needles.length };
};

const cells = [];
const same = { caches: { same: 0, of: 0 }, apps: { same: 0, of: 0 } };
const recallPairs = { of: 0, both: 0, onlyA: 0, onlyB: 0, neither: 0 };
for (const [model, name] of Object.entries(MODELS))
  for (const window of WINDOWS) {
    const [ca, cb] = ["twin", "q8"].map((arm) => callsOf(model, window, "counts", arm));
    const [na, nb] = ["twin", "q8"].map((arm) => callsOf(model, window, "prompts", arm));
    const lost = model === "qwen" && window === 32768;
    must(Object.keys(cb).length === 4 && Object.keys(nb).length === 6, `${model} ${window}: 8-bit calls missing`);
    must(lost ? !Object.keys(ca).length : Object.keys(ca).length === 4 && Object.keys(na).length === 6, `${model} ${window}: 32-bit calls missing`);
    must([...Object.values(ca), ...Object.values(cb)].every((r) => r.decoded === 96), `${model} ${window}: a counting reply is not 96 tokens`);
    for (const id of Object.keys(na)) {
      const [a, b] = [na[id], nb[id]];
      recallPairs.of++;
      recallPairs[a.correct ? (b.correct ? "both" : "onlyA") : b.correct ? "onlyB" : "neither"]++;
      same.caches.of++;
      if (a.reply.trim() === b.reply.trim()) same.caches.same++;
    }
    const [ea, eb] = ["twin", "q8"].map((arm) => engine(model, window, arm));
    for (const [arm, calls1, calls2] of [[ea, ca, na], [eb, cb, nb]])
      for (const [id, r] of Object.entries({ ...calls1, ...calls2 })) {
        const c = arm?.cases[id]?.[0];
        if (!c) continue;
        same.apps.of++;
        if ((c.content ?? "").trim() === r.reply.trim()) same.apps.same++;
      }
    const found = (o) => (Object.keys(o).length ? Object.values(o).filter((r) => r.correct).length : null);
    const pss = (...os) => {
      // One reading of 161 MiB, taken with a 3 GB model resident, is not plausible and is left out.
      const v = os.flatMap((o) => Object.values(o).map((r) => r.pss_mb)).filter((x) => x > 400);
      return v.length ? round(median(v), 1) : null;
    };
    cells.push({
      model: name,
      window: label(window),
      write: pair(ca, cb, (r) => r.decode_tps_adj),
      read: pair(ca, cb, reading),
      readS: pair(ca, cb, (r) => r.prefill_ms / 1000),
      recall: { a: found(na), b: found(nb), of: 6 },
      pss: { a: pss(ca, na), b: pss(cb, nb) },
      ow: {
        write: enginePair(ea, eb, engineWrite),
        read: enginePair(ea, eb, engineRead),
        recall: { a: engineRecall(ea)?.found ?? null, b: engineRecall(eb)?.found ?? null, of: 6 },
        rss: { a: ea?.rss ?? null, b: eb?.rss ?? null },
      },
    });
  }

// ---------- Conversations: a full-window first prompt, then three short questions about it ----------
const turnFiles = {
  2048: [join(SHORT, "results-2k-multiturn.jsonl")],
  4096: [join(SHORT, "results-4k-multiturn.jsonl")],
  8192: [join(SHORT, "results-8k-multiturn.jsonl")],
  16384: [join(APPS, "results-16k-multiturn.jsonl")],
  32768: [join(APPS, "results-32k-multiturn.jsonl")],
};
// Gemma 3 and Qwen3 at 32k: the first prompt was made 16 lines shorter, for both caches, so the replies fit the window.
const turnOverride = { "gemma-32768": join(LONG, "gemma-500/fair/mt.jsonl"), "qwen-32768": join(RAISED, "mt/mt-q8.jsonl") };
const chats = Object.entries(MODELS).flatMap(([model, name]) =>
  WINDOWS.map((window) => {
    const rows = (turnOverride[`${model}-${window}`] ? [turnOverride[`${model}-${window}`]] : turnFiles[window]).flatMap(jsonl).filter((r) => r.model === model && r.window === window && !r.error);
    const side = (arm) => {
      const last = new Map(rows.filter((r) => r.arm === arm && r.turn !== undefined && r.turn !== null).map((r) => [r.turn, r]));
      if (!last.size) return null;
      must(last.size === 4, `${model} ${window} ${arm}: ${last.size} turns`);
      const t = [0, 1, 2, 3].map((i) => last.get(i));
      return {
        firstS: round(t[0].prefill_ms / 1000, 1),
        // cut: the reply before this turn ran into its limit (96 tokens for the first, 24 after). ExecuServe keeps a
        // conversation only when a reply ends on the model's own end marker (0.1.2, Engine.kt), so it rereads after one.
        next: t.slice(1).map((r, i) => {
          const cut = t[i].decoded >= (i ? 24 : 96);
          must(cut === !(r.cached > 0), `${model} ${window} ${arm} turn ${i + 1}: cut ${cut}, reused ${r.cached > 0}`);
          return { s: round(r.prefill_ms / 1000, 2), reused: r.cached > 0 };
        }),
        right: t.filter((r) => r.correct).length,
      };
    };
    return { model: name, window: label(window), a: side("twin"), b: side("q8") };
  }),
);

// ---------- Qwen3's recall away from the phone, on the same files and prompts ----------
const recallFiles = {
  "16k": (k) => [join(LONG, `x86-needle/out/needle-16k-${k}.json`), ...["a", "b"].map((s) => join(LONG, `x86-needle24/out/needle-16k-${k}-shard-${s}.json`))],
  "32k": (k) => [join(LONG, `x86-needle/out/needle-32k-${k}.json`)],
};
const verdicts = (window, kind) => {
  const files = recallFiles[window](kind).filter(existsSync);
  if (!files.length) return null;
  return Object.fromEntries(files.flatMap((f) => json(f).cases.map((c) => [c.id, c.correct])));
};
// Exact two-sided McNemar test on the prompts only one of the two got right.
const mcnemar = (a, b) => {
  const [x, y] = [Object.keys(a).filter((i) => a[i] && !b[i]).length, Object.keys(a).filter((i) => !a[i] && b[i]).length];
  const n = x + y;
  let c = 1;
  let tail = 0;
  for (let k = 0; k <= Math.min(x, y); k++) {
    tail += c;
    c = (c * (n - k)) / (k + 1);
  }
  return { onlyFirst: x, onlySecond: y, p: round(Math.min(1, (2 * tail) / 2 ** n), 3) };
};
const qwenRecall = ["16k", "32k"].map((window) => {
  const v = Object.fromEntries(["hf", "f32kv", "q8kv", "pub"].map((k) => [k, verdicts(window, k)]));
  const count = (o) => (o ? Object.values(o).filter(Boolean).length : null);
  const of = Object.keys(v.hf).length;
  for (const k of ["f32kv", "q8kv"]) must(Object.keys(v[k]).length === of, `Qwen3 ${window} ${k}: prompts missing`);
  // The six of these the phone ran too: right there and on the PC, same files.
  const arms = window === "16k" ? ["twin", "q8"] : ["q8"];
  const shared = arms.map((arm) => {
    const onPhone = callsOf("qwen", window === "16k" ? 16384 : 32768, "prompts", arm);
    const pc = v[arm === "q8" ? "q8kv" : "f32kv"];
    must(Object.keys(onPhone).every((id) => id in pc), `Qwen3 ${window} ${arm}: the PC missed a phone prompt`);
    return { cache: arm === "q8" ? "8-bit" : "32-bit", phone: Object.values(onPhone).filter((r) => r.correct).length, pc: Object.keys(onPhone).filter((id) => pc[id]).length };
  });
  return {
    window,
    of,
    shared,
    original: count(v.hf),
    a: count(v.f32kv),
    b: count(v.q8kv),
    published: v.pub && Object.keys(v.pub).length === of ? count(v.pub) : null,
    tests: { caches: mcnemar(v.f32kv, v.q8kv), originalVsA: mcnemar(v.hf, v.f32kv), originalVsB: mcnemar(v.hf, v.q8kv), ...(v.pub && Object.keys(v.pub).length === of ? { originalVsPublished: mcnemar(v.hf, v.pub), aVsPublished: mcnemar(v.f32kv, v.pub) } : {}) },
  };
});

// ---------- The first study's 141 short questions, asked again on an x86 machine with the same files ----------
let seed = 1;
const random = () => {
  seed = (seed * 48271) % 2147483647;
  return seed / 2147483647;
};
const interval = (d, n = 10000) => {
  const means = Array.from({ length: n }, () => {
    let s = 0;
    for (let i = 0; i < d.length; i++) s += d[Math.floor(random() * d.length)];
    return s / d.length;
  }).sort((a, b) => a - b);
  return [round(means[Math.floor(0.025 * n)], 6), round(means[Math.floor(0.975 * n)], 6)];
};
const mean = (xs) => xs.reduce((s, x) => s + x, 0) / xs.length;
const questions = [
  ["llama", "Llama-3.2-1B-Instruct"],
  ["lfm", "LFM2.5-1.2B-Instruct"],
  ["qwen", "Qwen3-1.7B"],
].map(([model, file]) => {
  const x86 = json(join(ROOT, `release-int8/eval/eval-${file}.json`)).arms;
  // The same two files the phones ran: their hashes are in every phone record.
  const ran = Object.fromEntries(calls.filter((r) => r.model === model && r.window === 2048).map((r) => [r.arm, r.pte_sha]));
  must(x86.f32kv.sha256.startsWith(ran.twin) && x86.q8kv.sha256.startsWith(ran.q8), `${model}: not the same files`);
  const phone = Object.fromEntries(["f32kv", "q8kv"].map((k) => [k, json(join(ROOT, `phone-out/app-2k-${model}-${k}.json`)).heldout]));
  const side = (get, a, b) => {
    must(a.length === 141 && b.length === 141, `${model}: not 141 questions`);
    const d = a.map((r, i) => get(b[i]) - get(a[i]));
    const [low, high] = interval(d);
    return { a: round(mean(a.map(get))), b: round(mean(b.map(get))), change: round(mean(d), 6), median: round(median(d), 6), low, high, worse: d.filter((x) => x > 0.5).length, better: d.filter((x) => x < -0.5).length, keptA: a.filter((r) => r.top === r.fp32_top).length, keptB: b.filter((r) => r.top === r.fp32_top).length };
  };
  must(phone.f32kv.every((r, i) => r.fp32_top === x86.f32kv.per_row[i].fp32_top), `${model}: not the same questions`);
  return { model: MODELS[model], of: 141, phone: side((r) => r.kl, phone.f32kv, phone.q8kv), x86: side((r) => r.kl, x86.f32kv.per_row, x86.q8kv.per_row) };
});

// ---------- Qwen3 at 32k: what happened to each try ----------
// Android's own record of each kill; its sizes count in 1024s, so 8.2 there is 8.2 GiB.
const kills = json(join(LONG, "kill-records.json")).kills.map((k) => ({ app: k.app, mib: Number(k.pss.replace("GB", "")) * 1024, minutes: k.minutes, reason: k.reason, description: k.description }));
const qwenReplies = { ...callsOf("qwen", 32768, "counts", "q8"), ...callsOf("qwen", 32768, "prompts", "q8") };
const qwenEngine = engine("qwen", 32768, "q8");
const qwen32k = {
  kills,
  finished: {
    execuserve: { prompts: Object.keys(qwenReplies).length, turns: 4, mib: cells.find((c) => c.model === MODELS.qwen && c.window === "32k").pss.b },
    openweights: { prompts: Object.keys(qwenEngine.cases).length, mib: qwenEngine.rss },
  },
  sameReplies: Object.entries(qwenReplies).filter(([id, r]) => (qwenEngine.cases[id]?.[0].content ?? "").trim() === r.reply.trim()).length,
};

// ---------- Controls ----------
const base = jsonl(join(SHORT, "results-2k-base-counts.jsonl")).filter((r) => !r.error && r.valid === true);
const control = Object.entries(MODELS).flatMap(([model, name]) => {
  const side = (arm) => Object.fromEntries(base.filter((r) => r.model === model && r.arm === arm).map((r) => [r.prompt_id, r]));
  const p = pair(side("f32"), side("twin"), (r) => r.decode_tps_adj);
  return p.n ? [{ model: name, ...p }] : [];
});
// The build with the raised limit against the released app, on Gemma 3's 32k files.
const probe = jsonl(join(RAISED, "control/results-counts.jsonl")).filter((r) => !r.error && r.valid === true);
const raised = ["twin", "q8"].map((arm) => ({
  cache: arm === "twin" ? "32-bit" : "8-bit",
  // The same prompts in both builds.
  released: round(median(probe.filter((r) => r.arm === arm).map((r) => callsOf("gemma", 32768, "counts", arm)[r.prompt_id].decode_tps_adj)), 2),
  raised: round(median(probe.filter((r) => r.arm === arm).map((r) => r.decode_tps_adj)), 2),
  calls: probe.filter((r) => r.arm === arm).length,
}));

const graded = readFileSync(join(SHORT, "ow-results/bench-2k-graded.txt"), "utf8");
const benchmarks = Object.entries(MODELS).map(([model, name]) => {
  const side = (arm) => {
    const line = graded.split("\n").find((l) => l.startsWith(`${model}-2048-${arm}-`));
    return Object.fromEntries([...line.matchAll(/'(\w+)': '(\d+)\/(\d+)'/g)].map((m) => [m[1], { right: Number(m[2]), of: Number(m[3]) }]));
  };
  return { model: name, a: side("twin"), b: side("q8") };
});

const out = { cells, same, recallPairs, chats, qwen32k, qwenRecall, questions, control, raised, benchmarks };
writeFileSync(
  new URL("../lib/kv-apps-data.ts", import.meta.url),
  `// Generated by scripts/build-kv-apps-data.mjs from the app study's raw records. Do not edit by hand.\n// a is the 32-bit cache, b the 8-bit one. Speeds are tokens a second, memory MiB.\n\nexport const kvApps = ${JSON.stringify(out, null, 2)};\n`,
);
console.log(JSON.stringify({ qwen32k, same, recallPairs, qwenRecall, questions, control, raised }, null, 1));
for (const c of cells) console.log(c.model, c.window, "write", c.write.a, c.write.b, c.write.x, "| read", c.read.a, c.read.b, c.read.x, "| recall", c.recall.a, c.recall.b, "| rss", c.ow.rss.a, c.ow.rss.b, "| ow", c.ow.write.x, c.ow.read.x, c.ow.recall.a, c.ow.recall.b);
