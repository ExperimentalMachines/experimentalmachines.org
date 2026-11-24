import { PhaseExplainer, type PhaseExample } from "@/components/research/PhaseExplainer";
import Go from "@/components/home/Go";
import { link } from "@/components/home/ui";
import { DEVICE, DuoLabel } from "@/components/openweights/duo";
import DuoViews from "@/components/openweights/DuoViews";
import Switches from "@/components/openweights/Switches";
import { Scroll, grouped, slower, th, thNum } from "@/components/openweights/pd-parts";
import { Aligned, Swatch } from "@/components/research/Compare";
import Post, { Figure, Findings, More, postMetadata, Row, Rows, Section, Table } from "@/components/research/Post";
import { PhoneSpecs } from "@/components/research/ThreadFigures";
import {
  TIE_PCT,
  duo,
  failed,
  gapPct,
  gateTotals,
  mtkHot,
  mtkLinks,
  mtkMemory,
  mtkModels,
  mtkRun,
  mtkSessions,
  mtkSpec,
  name,
  promptShares,
  rankedValid,
  rateRatio,
  sdModels,
  sdSpec,
  warmOf,
  type MtkModel,
  type MtkProbe,
} from "@/lib/prefill-decode-mtk";

const href = "/experiments/dimensity-9300-snapdragon-8-gen-3/";

export const metadata = postMetadata(
  href,
  "A Galaxy Tab S10+ (Dimensity 9300+) and a Galaxy S24 Ultra (Snapdragon 8 Gen 3), compared on matching turns: which processor should read the prompt and which should write the reply, and what heat does to each.",
);

const range = (xs: number[], d = 1) =>
  Math.min(...xs).toFixed(d) === Math.max(...xs).toFixed(d) ? Math.min(...xs).toFixed(d) : `${Math.min(...xs).toFixed(d)} to ${Math.max(...xs).toFixed(d)}`;
const andList = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
const short = (m: { name: string; quant: string }) => `${m.name}${m.quant.startsWith("Q8_0") ? " Q8_0" : ""}`;
const tok = (x: number) => (x >= 100 ? grouped(x) : x.toFixed(1));
const known = (xs: (number | null)[]) => xs.filter((x): x is number => x !== null);
const pct = (x: number) => `${Math.round(x)}%`;

// The two devices, named the same way everywhere on the page.
const MTK = DEVICE.mtk;
const SD = DEVICE.sd;

// Short lists under a figure or in a method row: one point a line, instead of a paragraph.
const Bullets = ({ items, small = true }: { items: React.ReactNode[]; small?: boolean }) => (
  <ul className={`list-disc space-y-1.5 pl-5 marker:text-ink/30 ${small ? "mt-5 max-w-3xl text-sm leading-6 text-ink-soft" : ""}`}>
    {items
      .filter((x) => x !== null && x !== false && x !== "")
      .map((x, i) => (
        <li key={i}>{x}</li>
      ))}
  </ul>
);

// The comparison. For each model both devices ran: t is the tablet's run on the S24's turns, s the S24's
// run on the pairings the tablet ran (so pooled rates cover the same work), full the S24's whole run.
const both = duo;
const ratioOf = (m: MtkModel, phase: "prefill" | "decode", a: number, b: number) => rateRatio(m[phase], a, b);
const over = (pick: (x: (typeof both)[number]) => MtkModel, phase: "prefill" | "decode", a: number, b: number) => known(both.map((x) => ratioOf(pick(x), phase, a, b)));
const sdNpuPre = over((x) => x.s, "prefill", 2, 0);
const mtkNpuPre = over((x) => x.t, "prefill", 2, 0);
const sdNpuDec = over((x) => x.s, "decode", 2, 0);
const mtkNpuDec = over((x) => x.t, "decode", 2, 0);
const sdGpuPre = over((x) => x.s, "prefill", 1, 0);
const mtkGpuPre = over((x) => x.t, "prefill", 1, 0);
const npuBoth = sdNpuPre.length > 0 && mtkNpuPre.length > 0;
// Fastest among the pairings whose output held: a pairing whose every reply began with a stop token is left
// out (lib/prefill-decode-mtk.ts, failed).
const fastest = (m: MtkModel) => rankedValid(m)[0];
const failedCount = (m: MtkModel) => m.cells.flat().filter((c) => c !== null && failed(m, c)).length;
// Other valid pairings within the tie margin of the fastest: one kept run cannot tell them apart.
const nearFastest = (m: MtkModel) => {
  const [top, ...rest] = rankedValid(m);
  return top ? rest.filter((p) => gapPct(p.cell.seconds, top.cell.seconds) < TIE_PCT) : [];
};
// Each holds only for a non-empty list, so a headline never rests on no models.
const below = (xs: number[]) => xs.length > 0 && xs.every((x) => x < 1);
const close = (xs: number[]) => xs.length > 0 && xs.every((x) => x > 0.8 && x < 1.25);
const mostlyBelow = (xs: number[]) => xs.length > 0 && 2 * xs.filter((x) => x < 1).length > xs.length;

// The fastest pairing is each device's own best over the same turns, among the pairings it ran there.
const pickOf = (d: "mtk" | "sd") => both.map((x) => name(fastest(d === "sd" ? x.full : x.t)));
const commonest = (xs: string[]) => {
  const n = new Map<string, number>();
  for (const x of xs) n.set(x, (n.get(x) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1])[0] ?? ["", 0];
};
const [sdPick, sdPickN] = commonest(pickOf("sd"));
const [mtkPick, mtkPickN] = commonest(pickOf("mtk"));
// Per model: which device's fastest pairing finished the same turns first, and by how much less time. A gap
// under the tie margin is a tie: one kept run per pairing.
const leads = both.map(({ full, t }) => {
  const a = fastest(t).cell.seconds;
  const b = fastest(full).cell.seconds;
  const pct = gapPct(a, b);
  return { model: short(full), mtk: a < b && pct >= TIE_PCT, sd: b < a && pct >= TIE_PCT, pct };
});
const mtkWins = leads.filter((x) => x.mtk);
const sdWins = leads.filter((x) => x.sd);
const ties = leads.filter((x) => !x.mtk && !x.sd);
// Models where the tablet started most of its pairings warm and the S24 most of its own cool: the reverse
// of the usual heat, so the one place the comparison is not tilted toward the tablet by heat.
const mostlyWarm = (m: MtkModel) => 2 * warmOf(m).warm > warmOf(m).of;
const reversed = both.flatMap(({ full, t }, i) => (mostlyWarm(t) && !mostlyWarm(full) ? [leads[i]] : []));
// On the tablet: CPU only against NPU prefill with CPU decode, where both ran and both held.
const npuCpuGaps = both.flatMap(({ t }) => {
  const cpu = t.cells[0][0];
  const npu = t.cells[2][0];
  return cpu && npu && !failed(t, cpu) && !failed(t, npu) ? [gapPct(cpu.seconds, npu.seconds)] : [];
});
const npuCpuNotRun = both.filter(({ t }) => t.cells[2][0] === null).length;
// The tablet's NPU exports whose every NPU-prefilled reply began with a stop token, by model name (the two
// Qwen3 1.7B rows share one export), with the S24's first-token agreement on the same turns.
const brokenNpu = [
  ...new Map(
    both
      .filter(({ t }) => {
        const npu = t.cells[2].filter((c) => c !== null);
        return npu.length > 0 && npu.every((c) => failed(t, c!));
      })
      .map(({ t, s }) => [t.name, { t, s }]),
  ).values(),
];
// Where each device's fastest pairing spent its time. The reply is the decoding after the first token;
// the prompt is the rest of each turn: reading the new tokens, the first token and any handoff.
const split = (m: MtkModel) => {
  const r = fastest(m);
  const c = r.cell;
  return { pair: name(r), prompt: c.seconds * (1 - c.decodeShare), reply: c.seconds * c.decodeShare, share: 100 * c.decodeShare };
};
const splits = both.map(({ full, t }, i) => ({ m: full, mtk: split(t), sd: split(full), lead: leads[i] }));
const replyShare = (d: "mtk" | "sd") => splits.map((x) => x[d].share);
const promptShare = (d: "mtk" | "sd") => splits.map((x) => 100 - x[d].share);
const perTurn = (k: "newTokens" | "replyTokens") => both.flatMap(({ full, t }) => [t[k] / t.turns, full[k] / full.turns]);
const turnNew = both.length > 0 ? range(perTurn("newTokens"), 0) : "";
const turnReply = both.length > 0 ? range(perTurn("replyTokens"), 0) : "";
// Pairings left out of "fastest" because their output failed, on either device.
const anyFailed = both.some(({ full, t }) => failedCount(t) + failedCount(full) > 0);
// The GPU figures appear in the prefill finding only when both devices have them.
const gpuHidden = sdGpuPre.length === 0 || mtkGpuPre.length === 0;

// The NPU or the GPU (k) against the CPU at one phase, one row per model and one column per device: the
// processor's rate over the CPU's, with a short bar on a log scale (2x either way is the same length),
// blue where the processor was faster, orange where the CPU was. A table, so 18 bars do not stack.
const CPU_FASTER = "#d9480f";
function RatioCell({ r }: { r: number }) {
  const span = Math.log2(16);
  const w = Math.min(1, Math.abs(Math.log2(r)) / span);
  const color = r >= 1 ? "var(--color-blue)" : CPU_FASTER;
  return (
    <span className="inline-flex items-center justify-end gap-2">
      <span className="font-medium" style={{ color: r >= 1 ? "var(--color-blue-deep)" : CPU_FASTER }}>
        {r >= 10 ? r.toFixed(0) : r >= 1 ? r.toFixed(1) : r.toFixed(2)}×
      </span>
      <span aria-hidden className="relative hidden h-2 w-16 rounded-full bg-ink/5 sm:inline-block">
        <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${100 * w}%`, backgroundColor: color }} />
      </span>
    </span>
  );
}
// What ran each processor on each device: the ratios compare these runtimes and files, not only the chips.
const STACK: Record<1 | 2, Record<"mtk" | "sd", string>> = {
  2: { mtk: "MediaTek LlamaRuntime, its own export", sd: "llama.cpp Hexagon, the GGUF" },
  1: { mtk: "llama.cpp Vulkan, the GGUF", sd: "llama.cpp OpenCL, the GGUF" },
};
// The tablet's NPU export stores 8-bit weights up to 1.2B and 4-bit above (npuExport: A16W8 or A16W4).
const exportBits = (m: MtkModel) => (/W8$/.test(m.npuExport) ? "8-bit" : /W4$/.test(m.npuExport) ? "4-bit" : "");
function RatioTable({ k, phase }: { k: 1 | 2; phase: "prefill" | "decode" }) {
  const proc = k === 2 ? "NPU" : "GPU";
  const cell = (m: MtkModel, d: "mtk" | "sd") => {
    const r = ratioOf(m, phase, k, 0);
    if (r === null) return <span className="text-xs text-ink-soft">{d === "sd" ? "not compared" : m.fits === 4 ? "refused by memory guard" : "did not run"}</span>;
    return (
      <span className="inline-flex flex-col items-end">
        <RatioCell r={r} />
        {k === 2 && d === "mtk" && exportBits(m) && <span className="text-xs text-ink-soft">{exportBits(m)} export</span>}
      </span>
    );
  };
  return (
    <div>
      <Scroll label={`${proc} against CPU, ${phase}`}>
        <table className="w-full text-sm tabular-nums sm:min-w-[32rem]">
          <thead>
            <tr className="align-bottom">
              <th className={th}>Model</th>
              <th className={thNum}>
                {MTK}
                <span className="block font-normal">{STACK[k].mtk}</span>
              </th>
              <th className={`${thNum} pr-0`}>
                {SD}
                <span className="block font-normal">{STACK[k].sd}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {both.map(({ s, t }) => (
              <tr key={short(s)} className="border-t border-rule">
                <th scope="row" className="py-2.5 pr-4 text-left font-medium">
                  <DuoLabel m={s} />
                </th>
                <td className="py-2.5 pr-4 text-right">{cell(t, "mtk")}</td>
                <td className="py-2.5 text-right">{cell(s, "sd")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Scroll>
      <p className="mt-3 text-sm text-ink-soft">
        {proc} rate ÷ CPU rate. <span style={{ color: "var(--color-blue-deep)" }}>Blue</span>: the {proc} was faster; <span style={{ color: CPU_FASTER }}>orange</span>: the CPU
        was.<span className="hidden sm:inline"> Bars on a log scale, 2× either way the same length.</span>
      </p>
    </div>
  );
}

// Each processor's pooled rate at one phase, on each device: the figures the ratios are made from.
function RatesTable({ phase }: { phase: "prefill" | "decode" }) {
  const procs = ["CPU", "GPU", "NPU"] as const;
  const v = (m: MtkModel, k: number) => {
    const r = m[phase][k];
    return r ? tok(r.tokS) : "not run";
  };
  return (
    <Scroll label={`Tokens per second, ${phase}`}>
      <table className="w-full min-w-[40rem] text-sm tabular-nums">
        <thead>
          <tr>
            <th rowSpan={2} className={`${th} align-bottom`}>
              Model
            </th>
            {(["mtk", "sd"] as const).map((d) => (
              <th key={d} colSpan={3} scope="colgroup" className="pb-1 pl-6 text-left text-xs font-medium">
                {DEVICE[d]}
                <span className="block font-normal text-ink-soft">{d === "mtk" ? "CPU, GPU: llama.cpp; NPU: LlamaRuntime export" : "all three: llama.cpp, one GGUF"}</span>
              </th>
            ))}
          </tr>
          <tr className="align-bottom">
            {[MTK, SD].flatMap((d) =>
              procs.map((p, j) => (
                <th key={`${d}${p}`} scope="col" className={`${thNum} ${j === 0 ? "pl-6" : ""}`}>
                  {p}
                </th>
              )),
            )}
          </tr>
        </thead>
        <tbody>
          {both.map(({ s, t }) => (
            <tr key={short(s)} className="border-t border-rule">
              <th scope="row" className="py-2.5 pr-4 text-left font-medium">
                <DuoLabel m={s} />
              </th>
              {[t, s].flatMap((m, di) =>
                procs.map((_, k) => (
                  <td key={`${di}${k}`} className={`py-2.5 pr-4 text-right ${k === 0 ? "pl-6" : ""}`}>
                    {v(m, k)}
                  </td>
                )),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </Scroll>
  );
}

// Heat while the matrices ran, from each device's own logger over each model's timed turns.
const STATUS = ["none", "light", "moderate", "severe", "critical", "emergency", "shutdown"];
const heatOf = (m: MtkModel) => m.heat!;
const severeShare = (m: MtkModel) => {
  const c = heatOf(m).statusCounts;
  const all = Object.values(c).reduce((a, b) => a + b, 0);
  return (100 * Object.entries(c).reduce((a, [k, n]) => a + (Number(k) >= 3 ? n : 0), 0)) / Math.max(1, all);
};
const slowSum = (pick: (x: (typeof both)[number]) => MtkModel) => both.reduce((a, x) => a + heatOf(pick(x)).slowSteps, 0);
const allOnlineInMatrix = both.every(({ s, t }) => heatOf(s).allOnline && heatOf(t).allOnline);

// The heat probes: the same three Gemma 3 1B turns on the CPU, cool, then right after busy loops. The
// 20-minute probes followed a matrix; of the longer hard-throttle attempts, only each device's longest
// finished one is shown (the shorter attempts it superseded are left out).
const hot20 = mtkHot.filter((u) => !u.long);
const hotLongest = (["mtk", "sd"] as const).flatMap((d) => {
  const us = mtkHot.filter((u) => u.long && u.device === d && u.heatMinutes !== null);
  return us.length ? [us.reduce((a, b) => (b.heatMinutes! > a.heatMinutes! ? b : a))] : [];
});
const probes = [...hot20, ...hotLongest];
const lossOf = (u: (typeof mtkHot)[number], t: "6" | "2") => {
  const h = u.probes[`hot${t}`];
  const c = u.probes[`cool${t}`];
  return h && c ? 100 * (1 - h.decodeTokS / c.decodeTokS) : null;
};
// CPU decode lost on the 20-minute units that reached critical status (4), both thread counts.
const critLoss = (d: "mtk" | "sd") =>
  hot20.filter((u) => u.device === d).flatMap((u) => (["6", "2"] as const).flatMap((t) => ((u.probes[`hot${t}`]?.status ?? 0) >= 4 ? known([lossOf(u, t)]) : [])));
const sdLoss = critLoss("sd");
const mtkLoss = critLoss("mtk");
const coolStatus = (d: "mtk" | "sd") => hot20.filter((u) => u.device === d).flatMap((u) => (["cool6", "cool2"] as const).flatMap((k) => (u.probes[k] ? [u.probes[k].status] : [])));
// Every probe kept all eight cores online and lowered some clock limit: all a shell sees of a soft throttle.
const softOnly =
  probes.length > 0 &&
  probes.every(
    (u) =>
      u.minOnline === 8 &&
      (["6", "2"] as const).every((t) => {
        const h = u.probes[`hot${t}`];
        const c = u.probes[`cool${t}`];
        return !h || !c || h.ceilingsGhz.some((g, i) => g < c.ceilingsGhz[i]);
      }),
  );
const fell = sdLoss.length > 0 && mtkLoss.length > 0 && [...sdLoss, ...mtkLoss].every((x) => x > 0);
const noStall = probes.length > 0 && probes.every((u) => Object.values(u.probes).every((p) => p.slowSteps === 0));
// A device whose shown runs split by unit: some units never reached critical, others did. The Firebase lab
// hands out whichever unit is free, so a calm unit's long run must not read as the chip's behaviour.
const unitSplit = (["mtk", "sd"] as const).flatMap((d) => {
  const runsOf = (n: string) => probes.filter((u) => u.device === d && u.unit === n);
  const units = [...new Set(probes.filter((u) => u.device === d).map((u) => u.unit))];
  const calm = units.filter((n) => runsOf(n).every((u) => u.maxStatus < 4));
  const hot = units.filter((n) => !calm.includes(n));
  const mins = (ns: string[]) => andList(ns.flatMap(runsOf).flatMap((u) => (u.heatMinutes === null ? [] : [String(Math.round(u.heatMinutes))])));
  const peak = Math.max(...calm.flatMap(runsOf).map((u) => u.maxStatus));
  return calm.length && hot.length
    ? [
        `${DEVICE[d]} ${calm.length > 1 ? "units" : "unit"} ${andList(calm)} peaked at ${STATUS[peak]} after ${mins(calm)} minutes of heating; ${hot.length > 1 ? "units" : "unit"} ${andList(hot)} reached critical after ${mins(hot)}.`,
      ]
    : [];
});
// Long runs left out of the table on a unit no shown run used: another unit's result, named in one line so
// the table keeps one long run per device without hiding what that unit did.
const leftOut = mtkHot.filter((u) => u.long && u.heatMinutes !== null && !probes.includes(u) && !probes.some((p) => p.device === u.device && p.unit === u.unit));
// Each CPU policy's core type, in the order the loggers read the policies (lowest core first).
// Named by core type and core numbers, since two groups can share a type (two X4 groups on the tablet).
const groupsOf = (d: "mtk" | "sd") =>
  (d === "sd" ? sdSpec : mtkSpec).clusters.map((c) => `${c.type.replace("Cortex-", "")} (${c.cores.length > 2 ? `${c.cores[0]} to ${c.cores.at(-1)}` : c.cores.join(", ")})`);
// Whether a probe began with every core group's limit at its top clock (all cool probes did so far).
const atTop = (p: MtkProbe, d: "mtk" | "sd") => p.ceilingsGhz.every((g, i) => Math.abs(g - ((d === "sd" ? sdSpec : mtkSpec).clusters[i]?.ghz ?? 0)) < 0.01);
// One probe pair, cool → heated, for the clock-limit and longest-step readings; the two rates are KeptRows.
type ProbeView = "decode" | "prefill" | "limits" | "step";
const rateOf = (p: MtkProbe, view: ProbeView) => (view === "decode" ? p.decodeTokS : p.prefillTokS);
function ProbeCell({ c, h, view, d }: { c?: MtkProbe; h?: MtkProbe; view: ProbeView; d: "mtk" | "sd" }) {
  if (!c || !h) return <span className="text-ink-soft">not run</span>;
  if (view === "limits")
    return (
      <span className="block min-w-[16rem]">
        <span className="block whitespace-nowrap">
          status {c.status} → {h.status} {STATUS[h.status]}, AP {c.apC.toFixed(0)} → {h.apC.toFixed(0)} °C
        </span>
        <span className="block text-xs leading-5 text-ink-soft">
          {h.ceilingsGhz.map((g, i, all) => (
            <span key={i} className="mr-2 inline-block whitespace-nowrap">
              {groupsOf(d)[i] ?? `group ${i + 1}`} {atTop(c, d) ? "" : `${c.ceilingsGhz[i].toFixed(2)} → `}
              {g.toFixed(2)}
              {i === all.length - 1 ? " GHz" : ""}
            </span>
          ))}
        </span>
      </span>
    );
  if (view === "step")
    return (
      <span className="whitespace-nowrap">
        {grouped(c.longestStepMs)} → {grouped(h.longestStepMs)} ms
      </span>
    );
  return null;
}

// The probe runs in reading order: one device's runs together, shortest heating first, so a column compares
// the chips down the page (the owner found the mixed order hard to read). A row names its run in words.
const probeRuns = [...probes].sort((a, b) => (a.device === b.device ? (a.heatMinutes ?? 0) - (b.heatMinutes ?? 0) : a.device === "mtk" ? -1 : 1));
// Non-breaking spaces keep "154 min, moderate" on one line, so a narrow label breaks after the device name.
const runLabel = (u: (typeof probes)[number]) => `${DEVICE[u.device]}, ${u.heatMinutes === null ? "?" : Math.round(u.heatMinutes)}\u00a0min,\u00a0${STATUS[u.maxStatus]}`;
// One thread count's rates as the decode-stall post shows a pause: cool, heated and the speed kept.
function KeptRows({ view, t }: { view: "decode" | "prefill"; t: "6" | "2" }) {
  const show = (x: number) => (view === "decode" ? x.toFixed(1) : grouped(Math.round(x)));
  return (
    <Aligned
      label="Device, heating, hottest"
      head={["Cool", "Heated", "Speed kept"]}
      scales={[0, 0, 1]}
      rows={probeRuns.map((u) => {
        const c = u.probes[`cool${t}`];
        const h = u.probes[`hot${t}`];
        return {
          label: runLabel(u),
          cells:
            c && h
              ? [
                  { value: rateOf(c, view), shown: `${show(rateOf(c, view))} tok/s` },
                  { value: rateOf(h, view), shown: `${show(rateOf(h, view))} tok/s` },
                  { value: (100 * rateOf(h, view)) / rateOf(c, view), shown: pct((100 * rateOf(h, view)) / rateOf(c, view)) },
                ]
              : [null, null, null],
        };
      })}
    />
  );
}

const probeLegend: Record<ProbeView, string[]> = {
  decode: ["Cool and heated: tokens per second over the three turns, on one scale. Speed kept: heated ÷ cool."],
  prefill: ["Cool and heated: tokens per second over the three turns, on one scale. Speed kept: heated ÷ cool."],
  limits: [
    "Heat status and AP temperature as the first turn began, cool → heated; then each core group's CPU limit, heated.",
    ...(probes.every((u) => (["cool6", "cool2"] as const).every((k) => !u.probes[k] || atTop(u.probes[k], u.device)))
      ? ["Every cool run began with every limit at its top clock."]
      : []),
  ],
  step: ["The longest single decode step in the three turns."],
};

// Under each fastest pairing: how much longer CPU only took on that device (the study's baseline), any
// pairing within the tie margin, how many pairings started warm, and any left out because their output failed.
function DeviceNotes({ m }: { m: MtkModel }) {
  const r = fastest(m);
  const cpu = m.cells[0][0];
  const near = nearFastest(m);
  const w = warmOf(m);
  const f = failedCount(m);
  return (
    <>
      {!(r.prefill === "CPU" && r.decode === "CPU") && <span className="block text-xs text-ink-soft">{cpu ? `CPU only: ${slower(cpu.seconds, r.cell.seconds)}` : "CPU only: not run"}</span>}
      {near.length > 0 && <span className="block text-xs text-ink-soft">Tied within {TIE_PCT}%: {near.map(name).join(", ")}</span>}
      <span className="block text-xs text-ink-soft">
        Started warm: {w.warm} of {w.of}
      </span>
      {f > 0 && (
        <span className="block text-xs font-medium text-[#d9480f]">
          Output failed: {f} {f === 1 ? "pairing" : "pairings"}, left out
        </span>
      )}
    </>
  );
}

// Who finished a model's turns first, or a tie inside the margin.
const finish = (l: (typeof leads)[number]) => (l.mtk ? `${MTK}, ${pct(l.pct)} less time` : l.sd ? `${SD}, ${pct(l.pct)} less time` : `tie (${pct(l.pct)} apart)`);

// The fastest table as one card per model below md, so a phone shows both devices without scrolling.
function FastestCards() {
  return (
    <ul className="space-y-3 md:hidden">
      {both.map(({ full, t }, i) => {
        const l = leads[i];
        return (
          <li key={short(full)} className="rounded-2xl border border-rule p-4 text-sm tabular-nums">
            <p className="font-medium">
              <DuoLabel m={full} />
            </p>
            <dl className="mt-2 space-y-2">
              {(
                [
                  ["mtk", t],
                  ["sd", full],
                ] as const
              ).map(([d, m]) => (
                <div key={d}>
                  <dt className="text-xs text-ink-soft">{DEVICE[d]}</dt>
                  <dd>
                    <span className={(d === "mtk" ? l.mtk : l.sd) ? "font-medium text-blue-deep" : ""}>
                      {name(fastest(m))} · {grouped(fastest(m).cell.seconds)} s
                    </span>
                    <DeviceNotes m={m} />
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-2 text-xs text-ink-soft">Finished first: {finish(l)}</p>
          </li>
        );
      })}
    </ul>
  );
}

// Where the time went. The two colours are the prefill and decode of the local Copilot post's time split,
// checked as a pair against the card (dataviz validator: CVD ΔE 21, contrast over 3:1); every value is also
// written beside its colour, so no reading depends on colour alone.
const PROMPT = "#6741d9";
const REPLY = "#008f7a";

// One device's share of time across the models: the reply as the headline, the prompt beneath it.
function ShareTile({ d }: { d: "mtk" | "sd" }) {
  return (
    <div className="rounded-[1.5rem] bg-bench p-5 sm:p-6">
      <p className="text-sm font-medium">{DEVICE[d]}</p>
      <p className="display mt-3 text-4xl font-medium tabular-nums tracking-[-0.03em] sm:text-5xl">{range(replyShare(d), 0)}%</p>
      <div className="mt-3 space-y-1 text-sm">
        <p className="flex items-center gap-2">
          <Swatch color={REPLY} />
          of each model&apos;s time went to the reply
        </p>
        <p className="flex items-center gap-2 text-ink-soft">
          <Swatch color={PROMPT} />
          the prompt took {range(promptShare(d), 0)}%
        </p>
      </div>
    </div>
  );
}

// One device's cell in a model's row: its pairing and total, a bar on the row's scale, then each part's
// seconds and share. The device that finished the model's turns first is marked. The device is named by its
// column from md up, where the cell keeps the name for screen readers only; on a phone, where the columns stack, it shows.
function SplitCell({ d, x, max, first }: { d: "mtk" | "sd"; x: ReturnType<typeof split>; max: number; first: boolean }) {
  const total = x.prompt + x.reply;
  const parts = [
    { name: "Prompt", value: x.prompt, share: 100 - x.share, color: PROMPT },
    { name: "Reply", value: x.reply, share: x.share, color: REPLY },
  ];
  return (
    <div>
      <div className="flex items-end justify-between gap-3">
        <p className="min-w-0 text-xs leading-5 text-ink-soft">
          <span className="block text-sm text-ink md:sr-only">{DEVICE[d]}</span>
          {x.pair}
        </p>
        <p className={`shrink-0 text-right text-base font-medium tabular-nums ${first ? "text-blue-deep" : ""}`}>
          {first && <span className="mr-2 rounded-full bg-blue-deep px-2 py-0.5 align-middle text-[11px] font-medium text-white">first</span>}
          {grouped(total)} s
        </p>
      </div>
      <div className="mt-2 flex h-5 gap-0.5" style={{ width: `${(total / max) * 100}%` }}>
        {parts.map((g, k) => (
          // Focusable so a tap on a phone shows the same box a mouse does. A part of a few seconds keeps
          // two pixels, so it stays visible beside a reply a hundred times longer.
          <span key={g.name} tabIndex={-1} className="group relative h-full outline-none" style={{ width: `${(g.value / total) * 100}%`, minWidth: 2 }}>
            <span
              aria-hidden
              className={`absolute inset-0 origin-center transition-transform group-hover:scale-y-125 group-focus:scale-y-125 ${k === 0 ? "rounded-l-md" : "rounded-r-md"}`}
              style={{ backgroundColor: g.color }}
            />
            <span
              role="tooltip"
              className="pointer-events-none absolute bottom-full left-0 z-10 mb-2 whitespace-nowrap rounded-md border border-rule bg-white px-2.5 py-1 text-xs text-ink opacity-0 shadow-sm transition-opacity group-hover:opacity-100 group-focus:opacity-100"
            >
              {g.name} <span className="font-medium tabular-nums">{grouped(g.value)} s</span>
            </span>
          </span>
        ))}
      </div>
      <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs tabular-nums">
        {parts.map((g) => (
          <span key={g.name} className="inline-flex items-center gap-1.5">
            <Swatch color={g.color} />
            {g.name} {grouped(g.value)} s<span className="font-medium">· {pct(g.share)}</span>
          </span>
        ))}
      </p>
    </div>
  );
}

// The Dimensity always on the left and the Snapdragon on the right, each column headed by its share tile;
// one row per model, both bars on that row's scale so their lengths compare across the row.
const splitCols = "md:grid-cols-[10rem_minmax(0,1fr)_minmax(0,1fr)]";

function SplitFigure() {
  return (
    <div>
      <div className={`grid gap-x-8 gap-y-4 ${splitCols}`}>
        <span aria-hidden className="hidden md:block" />
        <ShareTile d="mtk" />
        <ShareTile d="sd" />
      </div>
      <ul className="mt-4">
        {splits.map(({ m, mtk, sd, lead }) => {
          const max = Math.max(mtk.prompt + mtk.reply, sd.prompt + sd.reply);
          return (
            <li key={short(m)} className={`grid gap-x-8 gap-y-4 border-t border-rule py-5 ${splitCols}`}>
              <p className="text-sm font-medium md:pt-1">
                <DuoLabel m={m} />
              </p>
              <SplitCell d="mtk" x={mtk} max={max} first={lead.mtk} />
              <SplitCell d="sd" x={sd} max={max} first={lead.sd} />
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// The first-token check, one row per model, both devices side by side.
// One device's three counts for a model, or why there are none.
const tokenVals = (m: MtkModel | undefined, d: "mtk" | "sd") => {
  if (!m?.npuFirstToken) return d === "mtk" && m?.fits === 4 ? "refused by memory guard" : "not run";
  const npuRow = m.cells[2].filter((c) => c !== null);
  return [`${m.npuFirstToken.same} of ${m.npuFirstToken.of}`, String(m.npuFirstToken.tokens), `${npuRow.reduce((a, c) => a + c!.eogFirst, 0)} of ${npuRow.length * m.turns}`];
};
// Below md: one short table per device, stacked, so a phone shows every column without panning.
function TokenStack() {
  const rows = byModel.filter((x) => x.sides.some(({ h }) => h.npuFirstToken));
  return (
    <div className="space-y-8 md:hidden">
      {(["mtk", "sd"] as const).map((d) => (
        <div key={d}>
          <p className="text-sm font-medium">{DEVICE[d]}</p>
          <table className="mt-2 w-full text-sm tabular-nums">
            <thead>
              <tr className="align-bottom">
                <th className={th}>Model</th>
                <th className={thNum}>Same as CPU only</th>
                <th className={thNum}>Distinct first tokens</th>
                <th className={`${thNum} pr-0`}>Stop token first</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((x) => {
                const v = tokenVals(x.sides.find((y) => y.d === d)?.h, d);
                return (
                  <tr key={x.key} className="border-t border-rule">
                    <th scope="row" className="py-2 pr-3 text-left font-medium">
                      {short(x.sides[0].m)}
                    </th>
                    {typeof v === "string" ? (
                      <td colSpan={3} className="py-2 text-right text-xs text-ink-soft">
                        {v}
                      </td>
                    ) : (
                      v.map((s, k) => (
                        <td key={k} className={`py-2 text-right ${k < 2 ? "pr-3" : ""} ${k === 2 && !s.startsWith("0 ") ? "font-medium text-[#d9480f]" : ""}`}>
                          {s}
                        </td>
                      ))
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  );
}

function TokenTable() {
  const rows = byModel.filter((x) => x.sides.some(({ h }) => h.npuFirstToken));
  const cols = ["Same as CPU only", "Distinct first tokens", "Stop token first"];
  return (
    <div className="hidden md:block">
      <Scroll label="The first reply token after an NPU prefill">
        <table className="w-full min-w-[44rem] text-sm tabular-nums">
          <thead>
            <tr>
              <th rowSpan={2} className={`${th} align-bottom`}>
                Model
              </th>
              {(["mtk", "sd"] as const).map((d) => (
                <th key={d} colSpan={3} scope="colgroup" className="pb-1 pl-6 text-left text-xs font-medium">
                  {DEVICE[d]}
                </th>
              ))}
            </tr>
            <tr className="align-bottom">
              {(["mtk", "sd"] as const).flatMap((d) =>
                cols.map((c, j) => (
                  <th key={`${d}${c}`} scope="col" className={`${thNum} ${j === 0 ? "pl-6" : ""}`}>
                    {c}
                  </th>
                )),
              )}
            </tr>
          </thead>
          <tbody>
            {rows.map((x) => (
              <tr key={x.key} className="border-t border-rule">
                <th scope="row" className="py-2.5 pr-4 text-left font-medium">
                  <DuoLabel m={x.sides[0].m} />
                </th>
                {(["mtk", "sd"] as const).flatMap((d) => {
                  const v = tokenVals(x.sides.find((y) => y.d === d)?.h, d);
                  if (typeof v === "string")
                    return [
                      <td key={d} colSpan={3} className="py-2.5 pl-6 pr-4 text-left text-xs text-ink-soft">
                        {v}
                      </td>,
                    ];
                  return v.map((s, k) => (
                    <td key={`${d}${k}`} className={`py-2.5 pr-4 text-right ${k === 0 ? "pl-6" : ""} ${k === 2 && !s.startsWith("0 ") ? "font-medium text-[#d9480f]" : ""}`}>
                      {s}
                    </td>
                  ));
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </Scroll>
    </div>
  );
}

// One option per model for the switchable detail; m is each device's whole run, h the run its heat and
// pooled figures are read over (the pairings both devices ran).
type ByModel = { key: string; sides: { d: "mtk" | "sd"; m: MtkModel; h: MtkModel }[] };
const byModel: ByModel[] = [
  ...[...both]
    .sort((a, b) => mtkModels.findIndex((m) => m.name === a.s.name && m.quant === a.s.quant) - mtkModels.findIndex((m) => m.name === b.s.name && m.quant === b.s.quant))
    .map(({ s, t, full }) => ({
      key: `${s.name} ${s.quant}`,
      sides: [
        { d: "mtk" as const, m: t, h: t },
        { d: "sd" as const, m: full, h: s },
      ],
    })),
  ...mtkModels
    .filter((m) => !both.some(({ s }) => s.name === m.name && s.quant === m.quant))
    .map((m) => ({ key: `${m.name} ${m.quant}`, sides: [{ d: "mtk" as const, m, h: m }] })),
];
const modelOptions: [string, string][] = byModel.map((x) => [x.key, short(x.sides[0].m)]);

// The per-pairing detail: three short views, a few columns each, each with its own legend.
const P3 = ["CPU", "GPU", "NPU"] as const;
const views = {
  handoff: ["Decoding", "Handoff"],
  steps: ["Slow steps", "Longest step", "End token"],
  heat: ["Start", "Gate", "Waited", "Capped, severe"],
} as const;
// The handoff column is each pairing's total over the model's turns (the build script sums every turn's
// copies); per turn it is that total over the turns.
const handoffPerTurnMs = (x: ByModel) =>
  x.sides.flatMap(({ m }) =>
    m.cells
      .flat()
      .filter((c) => c !== null && c.handoffSeconds > 0)
      .map((c) => (1000 * c!.handoffSeconds) / m.turns),
  );
const legendOf = (x: ByModel): Record<keyof typeof views, React.ReactNode[]> => ({
  handoff: [
    "Decoding: the share of the pairing's time spent writing the reply.",
    `Handoff: the total time, over all ${x.sides[0].m.turns} turns, spent copying the model's memory of the conversation from one processor to the other${
      handoffPerTurnMs(x).length > 0 ? `: ${range(handoffPerTurnMs(x), 0)} ms a turn` : ""
    }.`,
  ],
  steps: [
    `Slow steps: CPU decode steps over half a second; ${slowSum((x) => x.s)} on the ${SD} and ${slowSum((x) => x.t)} on the ${MTK}, all models.`,
    "Longest step: the longest single decode step.",
    "End token: turns where a stop token appeared, and how many began with one.",
  ],
  heat: [
    "Start: the median AP temperature as the turns began.",
    "Gate: whether the cooling gate passed. Waited: how long it waited.",
    "Capped, severe: turns that began with a CPU limit below its top, and with heat status 3 or more.",
  ],
});
// One pairing's values on one device, or why it has none.
const pairVals = (m: MtkModel, d: "mtk" | "sd", i: number, j: number, dc: string): Record<string, string> | string => {
  const c = m.cells[i][j];
  if (!c) return d === "sd" ? "not run, to match the tablet" : m.fits === 4 ? "refused by memory guard" : "did not fit in memory";
  return {
    Decoding: pct(100 * c.decodeShare),
    Handoff: c.handoffSeconds > 0 ? `${c.handoffSeconds.toFixed(2)} s` : "none",
    "Slow steps": dc === "CPU" ? String(c.stalls) : "n/a",
    "Longest step": `${grouped(1000 * c.longestStepS)} ms`,
    "End token": c.eogFirst > 0 ? `${c.eogTurns}, ${c.eogFirst} first` : String(c.eogTurns),
    Start: `${c.startApC.toFixed(1)} °C`,
    Gate: c.gate === "passed" ? "passed" : "ran out",
    Waited: c.gateWaitS === null ? "unread" : `${c.gateWaitS} s`,
    "Capped, severe": `${c.cappedTurns}, ${c.hotTurns} of ${m.turns}`,
  };
};
function PairTable({ x, view }: { x: ByModel; view: keyof typeof views }) {
  const cols = views[view];
  return (
    <div>
      <p className="text-sm text-ink-soft">
        Work per pairing: {grouped(x.sides[0].m.newTokens)} prompt and {grouped(x.sides[0].m.replyTokens)} reply tokens over {x.sides[0].m.turns} turns
        {x.sides.length > 1 ? ", the same on both." : `. Not run on the ${SD}.`}
      </p>
      <p className="mb-3 text-sm text-ink-soft">Units: {x.sides.map(({ d, m }) => `${DEVICE[d]} ${m.unit}`).join("; ")}.</p>
      {/* Below md: one table per device, stacked, so a phone sees each device's columns whole. */}
      <div className="space-y-6 md:hidden">
        {x.sides.map(({ d, m }) => (
          <div key={d}>
            <p className="text-sm font-medium">{DEVICE[d]}</p>
            <Scroll label={`${x.key} on the ${DEVICE[d]}: every pairing`}>
              <table className="w-full text-xs tabular-nums [&_td]:whitespace-nowrap">
                <thead>
                  <tr className="align-bottom">
                    <th className={th}>Pairing</th>
                    {cols.map((c, k) => (
                      <th key={c} scope="col" className={`${thNum} ${k === cols.length - 1 ? "pr-0" : "pr-3"}`}>
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {P3.flatMap((pf, i) =>
                    P3.map((dc, j) => {
                      const v = pairVals(m, d, i, j, dc);
                      return (
                        <tr key={`${pf}${dc}`} className="border-t border-rule">
                          <th scope="row" className="whitespace-nowrap py-2 pr-3 text-left font-medium">
                            {pf} → {dc}
                          </th>
                          {typeof v === "string" ? (
                            <td colSpan={cols.length} className="py-2 text-right text-ink-soft">
                              {v}
                            </td>
                          ) : (
                            cols.map((col, k) => (
                              <td key={col} className={`py-2 text-right ${k === cols.length - 1 ? "" : "pr-3"}`}>
                                {v[col]}
                              </td>
                            ))
                          )}
                        </tr>
                      );
                    }),
                  )}
                </tbody>
              </table>
            </Scroll>
          </div>
        ))}
      </div>
      <div className="hidden md:block">
        <Scroll label={`${x.key}: every pairing`}>
          {/* As wide as its columns, not the page: stretched to full width, five columns spread so far that
              each number sat a long way from its pairing (the owner found it too spaced out). */}
          <table className="w-auto text-sm tabular-nums [&_td]:whitespace-nowrap" style={{ minWidth: `${9 + 6 * cols.length * x.sides.length}rem` }}>
            <thead>
              <tr>
                <th rowSpan={2} className={`${th} align-bottom`}>
                  Pairing
                </th>
                {x.sides.map(({ d }) => (
                  <th key={d} colSpan={cols.length} scope="colgroup" className="pb-1 pl-6 text-left text-xs font-medium">
                    {DEVICE[d]}
                  </th>
                ))}
              </tr>
              <tr className="align-bottom">
                {x.sides.flatMap(({ d }) =>
                  cols.map((c, j) => (
                    <th key={`${d}${c}`} scope="col" className={`${thNum} ${j === 0 ? "pl-6" : ""}`}>
                      {c}
                    </th>
                  )),
                )}
              </tr>
            </thead>
            <tbody>
              {P3.flatMap((pf, i) =>
                P3.map((dc, j) => (
                  <tr key={`${pf}${dc}`} className="border-t border-rule">
                    <th scope="row" className="whitespace-nowrap py-2.5 pr-4 text-left font-medium">
                      {pf} → {dc}
                    </th>
                    {x.sides.flatMap(({ d, m }) => {
                      const v = pairVals(m, d, i, j, dc);
                      if (typeof v === "string")
                        return [
                          <td key={`${d}x`} colSpan={cols.length} className="py-2.5 pl-6 pr-4 text-left text-xs text-ink-soft">
                            {v}
                          </td>,
                        ];
                      return cols.map((col, k) => (
                        <td key={`${d}${col}`} className={`py-2.5 pr-4 text-right ${k === 0 ? "pl-6" : ""}`}>
                          {v[col]}
                        </td>
                      ));
                    })}
                  </tr>
                )),
              )}
            </tbody>
          </table>
        </Scroll>
      </div>
      <Bullets items={legendOf(x)[view]} />
    </div>
  );
}

// One model's heat on each device, side by side: five readings each.
function HeatCards({ x }: { x: ByModel }) {
  return (
    <div className={`grid gap-4 ${x.sides.length > 1 ? "md:grid-cols-2" : "md:max-w-[30rem]"}`}>
      {x.sides.map(({ d, h: m }) => {
        const h = heatOf(m);
        // The core group whose limit fell furthest below its top, not the lowest number in GHz.
        const cut = h.lowestGhz.map((g, i) => g / h.topGhz[i]);
        const low = cut.indexOf(Math.min(...cut));
        const all = Object.values(h.statusCounts).reduce((a, b) => a + b, 0);
        return (
          <div key={d} className="rounded-[1.5rem] bg-bench p-5 text-sm sm:p-6">
            <p className="font-medium">{DEVICE[d]}</p>
            <p className="mt-1 text-xs text-ink-soft">
              {h.timedMinutes} timed minutes, {grouped(h.samples)} clock samples, {grouped(all)} status readings
            </p>
            <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 tabular-nums">
              <dt className="text-ink-soft">Every CPU limit at its top</dt>
              <dd>{pct(h.topShare)} of samples</dd>
              <dt className="text-ink-soft">Deepest CPU limit cut</dt>
              <dd>
                {h.lowestGhz[low].toFixed(2)} of {h.topGhz[low].toFixed(2)} GHz <span className="text-ink-soft">({groupsOf(d)[low] ?? `group ${low + 1}`})</span>
              </dd>
              <dt className="text-ink-soft">Severe or worse</dt>
              <dd>
                {pct(severeShare(m))} of readings <span className="text-ink-soft">(critical {pct(h.criticalShare)})</span>
              </dd>
              <dt className="text-ink-soft">Hottest</dt>
              <dd>
                AP {h.maxApC === null ? "unread" : `${h.maxApC.toFixed(1)} °C`}, SKIN {h.maxSkinC === null ? "unread" : `${h.maxSkinC.toFixed(1)} °C`}
              </dd>
              <dt className="text-ink-soft">CPU decode steps over 0.5 s</dt>
              <dd>
                {h.slowSteps} of {grouped(h.cpuSteps)}
                {h.longestStepMs !== null && <span className="text-ink-soft">, longest {grouped(h.longestStepMs)} ms</span>}
              </dd>
            </dl>
          </div>
        );
      })}
      {x.sides.length === 1 && <p className="text-sm text-ink-soft md:col-span-2">Not run on the {SD}.</p>}
    </div>
  );
}

// The explainer's measured example: the smallest model on the S24's CPU for both phases, from this post's own data.
const phaseModel = sdModels[0];
const phaseCell = phaseModel?.cells[0]?.[0];
const phaseExample: PhaseExample | null =
  phaseModel && phaseCell
    ? {
        where: `${phaseModel.name} ${phaseModel.quant} on the ${SD}'s CPU`,
        prefillTokS: phaseCell.prefillTokS,
        decodeTokS: phaseCell.decodeTokS,
        promptTokens: phaseModel.newTokens / phaseModel.turns,
        replyTokens: phaseModel.replyTokens / phaseModel.turns,
        decodeShare: phaseCell.decodeShare,
      }
    : null;

// The CPU threads question: each device's longest heat probe started from an idle, cool device (status 0),
// so its cool runs at 6 and 2 threads are the cleanest same-turn comparison of thread counts the run has.
const idleRun = (d: "mtk" | "sd") => hotLongest.find((u) => u.device === d);
const idleDecode = (d: "mtk" | "sd", t: "6" | "2") => idleRun(d)?.probes[`cool${t}`]?.decodeTokS ?? null;
const threadsHurtSd = (idleDecode("sd", "2") ?? 0) > (idleDecode("sd", "6") ?? Infinity);
// Heated on purpose at the matrices' 6 threads: the share of its cool prefill rate the S24's CPU kept.
const sdPrefillKept = known(
  probes.filter((u) => u.device === "sd").map((u) => (u.probes.hot6 && u.probes.cool6 ? (100 * u.probes.hot6.prefillTokS) / u.probes.cool6.prefillTokS : null)),
);
// Tablet runs heated to critical (4) right after a model's pairings: the source of its 20-minute loss range.
const mtkCritRuns = hot20.filter((u) => u.device === "mtk" && u.maxStatus >= 4).length;

// Each device's cores by type, for the device cards' lede.
const WORD = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight"];
const coresOf = (spec: typeof mtkSpec, type: string) => spec.clusters.filter((c) => c.type === type).reduce((a, c) => a + c.cores.length, 0);
const say = (n: number) => WORD[n] ?? String(n);

// Models the tablet could not run every pairing of: no room for a CPU or GPU copy beside its NPU copy
// (5 pairings), or its NPU copy refused (4).
const fiveOnly = [...new Set(mtkModels.filter((m) => m.fits === 5).map(short))];
const fourOnly = [...new Set(mtkModels.filter((m) => m.fits === 4).map(short))];

// The memory figure. Below md, one card per model with both devices, so a phone never cuts a number.
const memCell = (m: MtkModel, k: number) => (m.npuMemoryMb === null ? (k === 1 ? "not run, to match the tablet" : m.fits === 4 ? "refused by memory guard" : "n/a") : `${grouped(m.npuMemoryMb)} MiB`);
const memSub = (m: MtkModel) => `${m.fits} of 9 pairings, ${m.processes} ${m.processes === 1 ? "process" : "processes"}`;
function MemoryFigure() {
  return (
    <>
      <ul className="space-y-3 md:hidden">
        {both.map(({ full, t }) => (
          <li key={short(full)} className="rounded-2xl border border-rule p-4 text-sm tabular-nums">
            <p className="font-medium">
              <DuoLabel m={full} />
            </p>
            <dl className="mt-2 space-y-2">
              {(
                [
                  ["mtk", t],
                  ["sd", full],
                ] as const
              ).map(([d, m], k) => (
                <div key={d}>
                  <dt className="text-xs text-ink-soft">{DEVICE[d]}</dt>
                  <dd>
                    {memCell(m, k)}
                    <span className="block text-xs text-ink-soft">{memSub(m)}</span>
                  </dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
      <div className="hidden md:block">
        <Table
          label="Memory each NPU copy took"
          head={["Model", MTK, SD]}
          min="32rem"
          rows={both.map(({ full, t }) => [
            <DuoLabel key="m" m={full} />,
            ...[t, full].map((m, k) => (
              <span key={k} className="block">
                {memCell(m, k)}
                <span className="block text-xs text-ink-soft">{memSub(m)}</span>
              </span>
            )),
          ])}
        />
      </div>
    </>
  );
}

// The words the findings and results use, defined before the findings (owner review, 2026-11-22).
const terms: [string, React.ReactNode][] = [
  ["Turn", "One message and the reply to it."],
  ["The models", "Q4_0 and Q8_0 are model files whose weights are stored in 4 and 8 bits, in GGUF, llama.cpp's file format. Hybrid: a model that mixes attention with other kinds of layers."],
  ["llama.cpp", "The open-source engine that ran the models on both devices' CPUs and GPUs, and on the Snapdragon's NPU."],
  ["Export", "The model file built for MediaTek's NPU runtime, with its own 8-bit or 4-bit weights. The Dimensity's NPU ran this, not the GGUF."],
  ["Stop token", "The token that ends a reply."],
  ["Threads", "How many CPU cores work on the model at once."],
  [
    "Cooling gate",
    `Before each pairing, a wait of up to ${mtkRun.gate.maxS / 60} minutes for ${mtkRun.gate.limitC} °C or less, every clock limit back at its top and no heat warning. When the wait ran out, the pairing started warm.`,
  ],
  ["Clock limit", "The top speed Android lets a group of CPU cores run at. It lowers it as the device heats."],
  ["Heat status", "Android's heat warning, 0 to 6: none, light, moderate, severe, critical, emergency, shutdown."],
  ["Unit", "One physical device."],
  ["Memory guard", "Our check that refuses to load a model copy that would leave too little free memory."],
];
function Terms() {
  return (
    <dl className="mt-8 grid gap-x-8 gap-y-3 text-sm leading-6 sm:grid-cols-[9rem_minmax(0,1fr)]">
      {terms.map(([t, d]) => (
        <div key={t} className="contents">
          <dt className="font-medium">{t}</dt>
          <dd className="text-ink-soft">{d}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function DimensitySnapdragon() {
  const stallPost = (
    <Go href="/experiments/decode-stall/" className={link}>
      the decode-stall post
    </Go>
  );
  const sdWarm = gateTotals.sd;
  const mtkWarm = gateTotals.mtk;
  const rev = reversed[0];
  const revOutcome = rev ? (rev.mtk ? "the tablet still finished first" : rev.sd ? "the phone finished first" : "the two tied") : "";
  const otherTies = ties.filter((x) => x !== rev);
  const brokenStop = brokenNpu.map(({ t }) => {
    const npu = t.cells[2].filter((c) => c !== null);
    return { label: t.name.split(" ").slice(1).join(" "), stop: npu.reduce((a, c) => a + c!.eogFirst, 0), of: npu.length * t.turns };
  });
  const brokenFamily = [...new Set(brokenNpu.map(({ t }) => t.name.split(" ")[0]))];
  const sdAgree = brokenNpu.reduce((a, { s }) => ({ same: a.same + (s.npuFirstToken?.same ?? 0), of: a.of + (s.npuFirstToken?.of ?? 0) }), { same: 0, of: 0 });
  return (
    <Post
      href={href}
      sources={[
        { label: "The tablet's run notes", href: mtkLinks.notes },
        { label: "The tablet's raw results", href: mtkLinks.results },
        { label: "The tablet's benchmark", href: mtkLinks.bench },
        { label: "The S24's run notes", href: mtkLinks.sdNotes },
        { label: "The S24's raw results", href: mtkLinks.sdResults },
        { label: "The S24's benchmark", href: mtkLinks.sdBench },
      ]}
      sourcesNote="Every table and chart is generated from the raw results in the OpenWeights repository, both devices' through the same script and the same checks."
      related={["/experiments/prefill-decode/", "/experiments/decode-stall/", "/experiments/8-elite-dimensity/"]}
    >
      {phaseExample && (
        <Section id="phases" title="Reading the prompt, writing the reply">
          <Figure id="explainer" title="Prefill and decode" lede="Every reply has two phases, and they load the phone in different ways.">
            <PhaseExplainer example={phaseExample} pairing />
            <Terms />
          </Figure>
        </Section>
      )}

      <Section id="findings" title="What we found">
        <Findings
          items={
            both.length === 0
              ? [{ headline: "No model has finished on both devices yet", line: <>The comparison appears here once one has.</> }]
              : [
                  {
                    headline: sdPick !== mtkPick ? `Fastest pairing: ${sdPick} on the Snapdragon, ${mtkPick} on the Dimensity` : `Fastest pairing: ${sdPick} on both`,
                    line: (
                      <>
                        {sdPick} on {sdPickN} of {both.length} models on the {SD}; {mtkPick} on {mtkPickN} of {both.length} on the {MTK}
                        {npuCpuGaps.length > 0 &&
                          `, where NPU prefill with CPU decode came within ${pct(Math.max(...npuCpuGaps))} on the ${npuCpuGaps.length} models where it ran and its output held${
                            npuCpuNotRun > 0 ? `, and could not run on ${npuCpuNotRun} for lack of memory` : ""
                          }`}
                        .
                      </>
                    ),
                  },
                  ...(npuBoth
                    ? [
                        {
                          headline:
                            Math.min(...sdNpuPre) >= 2 && mostlyBelow(mtkNpuPre)
                              ? "Prefill: the Snapdragon's NPU is several times its CPU; the Dimensity's mostly trails it"
                              : "Prefill: the NPU against the CPU",
                          line: (
                            <>
                              NPU against CPU: {range(sdNpuPre, 1)}× on the {SD}, {range(mtkNpuPre, 2)}× on the {MTK}
                              {!gpuHidden && `; the GPUs, through llama.cpp, ${range(sdGpuPre, 2)}× and ${range(mtkGpuPre, 2)}×`}. Reading the prompt took only{" "}
                              {range(promptShares, 0)}% of each fastest pairing&apos;s time.
                            </>
                          ),
                        },
                        {
                          headline:
                            below(sdNpuDec) && below(mtkNpuDec)
                              ? "Decode: both NPUs trail their CPUs"
                              : below(mtkNpuDec) && close(sdNpuDec)
                                ? "Decode: the Snapdragon's NPU matches its CPU; the Dimensity's trails it"
                                : "Decode: the NPU against the CPU",
                          line: (
                            <>
                              NPU against CPU: {range(sdNpuDec, 2)}× on the {SD}, {range(mtkNpuDec, 2)}× on the {MTK}.
                              {threadsHurtSd && " The CPUs used 6 threads; from idle, the phone's CPU wrote faster on 2, so its CPU figures may be low."}
                            </>
                          ),
                        },
                      ]
                    : []),
                  {
                    headline:
                      2 * mtkWins.length > leads.length && 2 * sdWarm.warm > sdWarm.of
                        ? `The ${MTK} finished most models first; the phone mostly started warm`
                        : 2 * mtkWins.length > leads.length
                          ? `The ${MTK} finished most models first`
                          : 2 * sdWins.length > leads.length
                            ? `The ${SD} finished most models first`
                            : "Finishes were split between the devices",
                    line: (
                      <>
                        {MTK} first on {mtkWins.length} of {leads.length}, by up to {pct(Math.max(0, ...mtkWins.map((x) => x.pct)))}
                        {sdWins.length > 0 && `; ${SD} first on ${andList(sdWins.map((x) => x.model))}`}
                        {otherTies.length > 0 && `; tied on ${andList(otherTies.map((x) => x.model))}`}. Of the {sdWarm.of} pairings both devices ran, the phone passed the cooling gate on{" "}
                        {sdWarm.of - sdWarm.warm}, the tablet on {mtkWarm.of - mtkWarm.warm}.
                        {rev && ` On ${rev.model}, the one model where the tablet started warm instead, ${revOutcome}.`}
                      </>
                    ),
                  },
                  ...(brokenNpu.length > 0
                    ? [
                        {
                          headline: `The Dimensity's NPU export broke ${andList(brokenFamily)}`,
                          line: (
                            <>
                              After its NPU read the prompt, every reply began with a stop token ({brokenStop.map((x) => `${x.label}: ${x.stop} of ${x.of} turns`).join("; ")}), so a chat
                              would have ended at once. The Snapdragon&apos;s NPU chose its CPU&apos;s first token on {sdAgree.same} of the same {sdAgree.of}.
                            </>
                          ),
                        },
                      ]
                    : []),
                  {
                    headline: fell && softOnly && noStall ? "Heat slowed the CPUs but never stalled them" : "Heat on the two devices",
                    line: (
                      <>
                        {fell &&
                          `Heated on purpose right after a model's pairings, until Android reported critical, the phone's CPU wrote ${range(sdLoss, 0)}% slower; the ${
                            mtkCritRuns === 1 ? "one tablet run" : "tablet runs"
                          } that got as hot, ${range(mtkLoss, 0)}%. `}
                        {softOnly && noStall && (
                          <>All eight cores read online and no decode step took over half a second, unlike the Snapdragon 8 Elite Gen 5 in {stallPost}.</>
                        )}
                      </>
                    ),
                  },
                ]
          }
        />
      </Section>

      <Section id="results" title="The results">
        <Figure
          id="devices"
          centerNote
          title="Two devices of one generation"
          lede={`The tablet has ${say(coresOf(mtkSpec, "Cortex-X4"))} Cortex-X4 cores, Arm's largest, and ${say(coresOf(mtkSpec, "Cortex-A720"))} Cortex-A720; the phone has ${say(
            coresOf(sdSpec, "Cortex-X4"),
          )} X4, ${say(coresOf(sdSpec, "Cortex-A720"))} A720 and ${say(coresOf(sdSpec, "Cortex-A520"))} small Cortex-A520. Each vendor has its own GPU and NPU.`}
          note="Core types and top clocks from the devices' CPU registers and clock limits."
        >
          <PhoneSpecs phones={[mtkSpec, sdSpec]} throttle={false} />
        </Figure>

        <Figure id="npu" title="The NPU and the GPU against the CPU" lede="Each processor's rate as a multiple of the CPU's, on the same turns, model by model.">
          <Switches
            axes={[
              {
                title: "Show",
                options: [
                  ["2", "NPU against CPU"],
                  ["1", "GPU against CPU"],
                  ["rates", "Tokens per second"],
                ],
              },
              {
                title: "Phase",
                options: [
                  ["prefill", "Reading the prompt"],
                  ["decode", "Writing the reply"],
                ],
              },
            ]}
            views={Object.fromEntries(
              (["prefill", "decode"] as const).flatMap((ph) => [
                ...([2, 1] as const).map((k) => [`${k}:${ph}`, <RatioTable key={`${k}${ph}`} k={k} phase={ph} />]),
                [`rates:${ph}`, <RatesTable key={`r${ph}`} phase={ph} />],
              ]),
            )}
          />
          <Bullets
            items={[
              "Rates are tokens per second. Each pools the pairings that used that processor, the same pairings on both devices.",
              "Under each device, what ran the processor, so a ratio compares runtimes and files as well as chips.",
              2 * sdWarm.warm > sdWarm.of &&
                sdPrefillKept.length > 0 &&
                `The ${SD}'s CPU rates were measured warm: heated on purpose its CPU read prompts at ${range(sdPrefillKept, 0)}% of its cool rate. Its NPU ratios may be high for that.`,
            ]}
          />
        </Figure>

        <Figure
          id="fastest"
          title="The fastest pairing for each model"
          lede="Each device's fastest, over the same turns."
        >
          <FastestCards />
          <div className="hidden md:block">
            <Scroll label="The fastest pairing for each model">
              <table className="w-full min-w-[40rem] text-sm tabular-nums">
                <thead>
                  <tr className="align-bottom">
                    <th className={th}>Model</th>
                    <th className={th}>{MTK}</th>
                    <th className={th}>{SD}</th>
                    <th className={`${thNum} pr-0`}>Finished first</th>
                  </tr>
                </thead>
                <tbody>
                  {both.map(({ full, t }, i) => {
                    const a = fastest(t);
                    const b = fastest(full);
                    const l = leads[i];
                    return (
                      <tr key={short(full)} className="border-t border-rule">
                        <th scope="row" className="py-3 pr-4 text-left font-medium">
                          <DuoLabel m={full} />
                        </th>
                        <td className="whitespace-nowrap py-3 pr-4">
                          <span className={l.mtk ? "font-medium text-blue-deep" : ""}>
                            {name(a)} · {grouped(a.cell.seconds)} s
                          </span>
                          <DeviceNotes m={t} />
                        </td>
                        <td className="whitespace-nowrap py-3 pr-4">
                          <span className={l.sd ? "font-medium text-blue-deep" : ""}>
                            {name(b)} · {grouped(b.cell.seconds)} s
                          </span>
                          <DeviceNotes m={full} />
                        </td>
                        <td className="whitespace-nowrap py-3 text-right">{l.mtk ? `${MTK} (${pct(l.pct)} less time)` : l.sd ? `${SD} (${pct(l.pct)} less time)` : finish(l)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Scroll>
          </div>
          <Bullets
            items={[
              "NPU → CPU: the NPU reads the prompt, the CPU writes the reply. Times are totals for the model's turns.",
              `Under each: how much longer CPU only took, unless it was the fastest; any pairing within ${TIE_PCT}%; and how many of its pairings started warm.`,
              `Gaps under ${TIE_PCT}% are ties: run order or the unit can move a total a few percent.`,
              anyFailed && "Output failed: every reply began with a stop token. Those pairings are left out of the fastest.",
              fiveOnly.length > 0 &&
                `${andList(fiveOnly)}: the tablet had no room for a CPU or GPU copy beside the NPU copy, so it ran the 5 pairings that stay on one side.${
                  fourOnly.length > 0 ? ` ${andList(fourOnly)}: the memory guard refused its NPU copy, so 4.` : ""
                }`,
              sdModels.some((m) => m.fits < 9) && `${andList(sdModels.filter((m) => m.fits < 9).map(short))}: the ${SD} ran only the pairings the tablet ran.`,
            ]}
          />
        </Figure>

        <Figure id="split" title="Where the time went" lede="Each device's fastest pairing from the table above, split into reading the prompt and writing the reply.">
          <SplitFigure />
          <Bullets
            items={[
              "Prompt: reading the turn's new tokens, the first token and any handoff. Reply: the decoding after the first token.",
              both.length > 0 && `Each turn read ${turnNew} new prompt tokens on average and wrote ${turnReply} reply tokens.`,
              "In each row both bars share one scale, the longer total filling its column; across rows, compare the seconds.",
              `First: the device whose fastest pairing finished the model's turns in at least ${TIE_PCT}% less time.`,
              "Turns that read more prompt per reply token would shift these totals; this run did not measure that.",
            ]}
          />
        </Figure>

        <Figure id="matrices" title="Every pairing, model by model" lede="One pairing grid per device: the row read the prompt, the column wrote the reply.">
          <div id="processors" className="scroll-mt-28 lg:scroll-mt-16">
            <DuoViews />
          </div>
        </Figure>

        <Figure
          id="pairings"
          title="Every pairing: handoff, steps and the heat it started in"
          lede="What the pairing grids do not show, pairing by pairing."
        >
          <Switches
            axes={[
              { title: "Model", options: modelOptions },
              {
                title: "Show",
                options: [
                  ["handoff", "Decode share and handoff"],
                  ["steps", "Steps and end tokens"],
                  ["heat", "Starting heat"],
                ],
              },
            ]}
            views={Object.fromEntries(
              byModel.flatMap((x) => (["handoff", "steps", "heat"] as const).map((v) => [`${x.key}:${v}`, <PairTable key={`${x.key}${v}`} x={x} view={v} />])),
            )}
          />
        </Figure>

        <Figure id="heat" title="Heat while each model ran" lede="Each device's own logger, read only while that model's turns were being timed.">
          <Switches axes={[{ title: "Model", options: modelOptions }]} views={Object.fromEntries(byModel.map((x) => [x.key, <HeatCards key={x.key} x={x} />]))} />
          <Bullets
            items={[
              `Clock limits every ${range(
                mtkSessions.map((x) => x.everyS),
                0,
              )} seconds; Android's heat status every ${range(
                mtkSessions.map((x) => x.statusEveryS),
                0,
              )}.`,
              "AP is the main chip's temperature sensor; SKIN is the casing's.",
              allOnlineInMatrix && "All eight cores read online in every sample, on both devices.",
            ]}
          />
        </Figure>

        <Figure
          id="throttle"
          title="Heated on purpose"
          lede="How much speed each device kept once heated on purpose: the same three Gemma 3 1B turns on the CPU, run cool, then again right after busy loops heated the device."
        >
          <Switches
            axes={[
              {
                title: "Show",
                options: [
                  ["decode", "Decode rate"],
                  ["prefill", "Prefill rate"],
                  ["limits", "Heat and clock limits"],
                  ["step", "Longest decode step"],
                ],
              },
            ]}
            views={Object.fromEntries(
              (["decode", "prefill", "limits", "step"] as const).map((v) => [
                v,
                <div key={v}>
                  {v === "decode" || v === "prefill" ? (
                    <div className="space-y-4">
                      <p className="text-sm font-medium">6 threads</p>
                      <KeptRows view={v} t="6" />
                      <p className="pt-2 text-sm font-medium">2 threads</p>
                      <KeptRows view={v} t="2" />
                    </div>
                  ) : (
                    <Table
                      key={v}
                      label={`Heated on purpose: ${v}`}
                      head={["Device", "Heated for", "Hottest", "6 threads", "2 threads"]}
                      min={v === "limits" ? "52rem" : "40rem"}
                      rows={probeRuns.map((u) => [
                        <span key="d" className="whitespace-nowrap">
                          {DEVICE[u.device]}
                        </span>,
                        <span key="h" className="whitespace-nowrap">
                          {u.heatMinutes === null ? "?" : Math.round(u.heatMinutes)} min
                        </span>,
                        <span key="p" className="whitespace-nowrap">
                          {STATUS[u.maxStatus]}
                        </span>,
                        <ProbeCell key="6" c={u.probes.cool6} h={u.probes.hot6} view={v} d={u.device} />,
                        <ProbeCell key="2" c={u.probes.cool2} h={u.probes.hot2} view={v} d={u.device} />,
                      ])}
                    />
                  )}
                  <Bullets items={probeLegend[v]} />
                </div>,
              ]),
            )}
          />
          <Bullets
            items={[
              "Hottest: Android's heat status at its highest during the run.",
              `The ${andList(probeRuns.filter((u) => u.long && u.heatMinutes !== null).map((u) => Math.round(u.heatMinutes!)).sort((x, y) => x - y).map(String))}-minute runs started from an idle device; the others right after that model's pairings.`,
              `The 2-thread probe came after the 6-thread one and another ${range(known(probes.map((u) => u.heat2Minutes)), 0)} minutes of heating.`,
              ...unitSplit,
              ...leftOut.map(
                (u) =>
                  `A ${Math.round(u.heatMinutes!)}-minute ${DEVICE[u.device]} run on unit ${u.unit}, started from idle, reached ${STATUS[u.maxStatus]}; the table keeps each device's longest run.`,
              ),
              softOnly && "Every run lowered its CPU clock limits.",
              coolStatus("sd").length > 0 &&
                coolStatus("mtk").length > 0 &&
                Math.min(...coolStatus("sd")) > Math.max(...coolStatus("mtk")) &&
                `After a model's pairings, the ${SD} started its cool runs warmer: status ${range(coolStatus("sd"), 0)} against ${range(coolStatus("mtk"), 0)}.`,
              "Units and starting heat differ, so these runs do not show which chip throttles more.",
              "A shell sees whether cores are online, not the pause switches themselves.",
              "On the Snapdragon 8 Elite Gen 5, the hard throttle paused six cores.",
            ]}
          />
        </Figure>

        <Figure
          id="token"
          title="The first reply token after an NPU prefill"
          lede="How often the reply's first token, after the NPU read the prompt, was the one CPU only chose on the same turn."
        >
          <TokenStack />
          <TokenTable />
          <Bullets
            items={[
              "Same and stop-token counts: one per turn and per pairing that read the prompt on the NPU, the same pairings on both.",
              "Distinct first tokens: how many different first tokens those replies began with.",
              <>
                <span className="font-medium text-[#d9480f]">Orange</span>: replies that began with a stop token after the NPU read the prompt.
              </>,
              `The ${MTK}'s NPU reads its own export, so its first token can differ.`,
              <>
                Every Qwen3 reply after the {MTK}&apos;s NPU read the prompt began with <code>&lt;|file_sep|&gt;</code>, a file-separator token that llama.cpp treats as end-of-generation, where CPU only began with{" "}
                <code>&lt;think&gt;</code>. Calibrating the export on nine prompts instead of two did not change it on any of 23 turns; the cause is still unknown.
              </>,
              "Agreement with CPU only is not a measure of answer quality.",
            ]}
          />
        </Figure>

        <Figure id="memory" title="Memory each NPU copy took" lede="How much free memory each device lost loading the model for its NPU, the median over its loads.">
          <MemoryFigure />
          <Bullets
            items={[
              `${MTK}: beside the NPU copy of Qwen3 1.7B, ${(mtkMemory.leftMb / 1024).toFixed(1)} GiB was free.`,
              `A CPU or GPU copy of Qwen3 1.7B Q4_0 needed ${(mtkMemory.neededMb / 1024).toFixed(1)} GiB, our margin included.`,
              `${SD}: one GGUF for every processor, but a copy per processor, so some models needed more than one process.`,
            ]}
          />
        </Figure>

        <More id="numbers" title="What each logger read" summary="The files and services both devices' loggers read">
          <Table
            label="What each device's logger read"
            head={["Reading", "Source, on both devices"]}
            min="30rem"
            rows={[
              ["CPU clock limits", "scaling_max_freq of each CPU policy"],
              ["Cores online", "/sys/devices/system/cpu/online"],
              ["Heat status, AP, SKIN", "dumpsys thermalservice"],
            ]}
          />
        </More>
      </Section>

      <Section id="method" title="How we ran it">
        <Rows>
          <Row label="Devices">
            <Bullets
              small={false}
              items={[
                `Galaxy Tab S10+ tablet (${MTK}) and Galaxy S24 Ultra phone (${SD}): 12 GB, Android 16.`,
                `Firebase Device Streaming, shell only, ${mtkRun.dates}.`,
                "One unit per model on each device, not always the same one, after a warm-up.",
              ]}
            />
          </Row>
          <Row label="Runtimes">
            <Bullets
              small={false}
              items={[
                `CPU and GPU: llama.cpp ${mtkRun.llamacpp}, 6 threads, the same revision and CPU target on both.`,
                `GPU API: Vulkan on the ${MTK}, OpenCL on the ${SD}.`,
                `NPU on the ${MTK}: MediaTek's LlamaRuntime (ExecuTorch ${mtkRun.executorch}), on its own export (8-bit weights up to 1.2B, 4-bit above).`,
                `NPU on the ${SD}: llama.cpp's Hexagon backend, on the same GGUF.`,
                `Qwen3 1.7B Q4_0 and Q8_0 share one NPU export on the ${MTK}.`,
              ]}
            />
          </Row>
          <Row label="Models and turns">
            <Bullets
              small={false}
              items={[
                `${new Set(mtkModels.map((m) => m.name)).size} models in ${mtkModels.length} rows: Qwen3 1.7B at both Q4_0 and Q8_0.`,
                "The same GGUF files on both.",
                `The same turns on both, within the tablet NPU's ${grouped(mtkRun.windowTokens)}-token window.`,
                ...both.filter(({ s }) => s.convs < 9).map(({ s }) => `${short(s)}: ${s.convs} of the 9 conversations, on both.`),
              ]}
            />
          </Row>
          <Row label="Fixed work">
            <Bullets
              small={false}
              items={["Each reply runs to the dataset's reply length, even past a stop token.", "Each next turn starts from the dataset's history, not the model's reply."]}
            />
          </Row>
          <Row label="Order">
            <Bullets
              small={false}
              items={[
                "Each model's pairings in a seeded order.",
                "The same logger on both devices.",
                "After each turn, outside the timing, the S24 also read Android's heat status; the tablet read its clocks.",
              ]}
            />
          </Row>
        </Rows>
      </Section>

      <Section id="limits" title="Limits">
        <Rows>
          <Row label="Two devices">
            <Bullets
              small={false}
              items={[
                "Different NPU software and files.",
                "Different form factors and cooling: a tablet and a phone.",
                "So this compares two devices with the runtimes we could run on them, not chips alone.",
              ]}
            />
          </Row>
          <Row label="Threads">
            <Bullets
              small={false}
              items={[
                "Not pinned to cores, so on the phone the scheduler may place some on its two small Cortex-A520 cores.",
                idleDecode("sd", "6") !== null &&
                  idleDecode("sd", "2") !== null &&
                  idleDecode("mtk", "6") !== null &&
                  idleDecode("mtk", "2") !== null &&
                  `From idle, the phone's CPU wrote ${idleDecode("sd", "2")!.toFixed(1)} tokens a second on 2 threads against ${idleDecode("sd", "6")!.toFixed(1)} on 6; the tablet's ${idleDecode(
                    "mtk",
                    "2",
                  )!.toFixed(1)} against ${idleDecode("mtk", "6")!.toFixed(1)}.`,
                "We did not rerun the comparison at other thread counts.",
              ]}
            />
          </Row>
          <Row label="Processes">
            <Bullets
              small={false}
              items={[
                "Memory split some models into several processes on one unit; the memory table counts them.",
                "A split changes the run order and which copies load together.",
                "Qwen3 4B on the Snapdragon: its memory guard's margin was lowered to 768 MiB so two copies fit.",
              ]}
            />
          </Row>
          <Row label="Runs">
            <Bullets
              small={false}
              items={[
                `One kept timed run per pairing; for ${MTK} Llama 3.2 1B, the second run.`,
                `${MTK} Llama 3.2 1B ran a second time, once its NPU runtime applied the model's position scaling; the first run's NPU replies drifted past a few hundred tokens.`,
              ]}
            />
          </Row>
          <Row label="Other chips">
            <Bullets
              small={false}
              items={[
                "The Firebase catalog open to us offered no Dimensity 9400 or 9500; the Tab S10+ was its only MediaTek flagship.",
                "Exynos 2400, Tensor G5 and Tensor G6: the shell was refused every NPU device node, so they are not compared.",
              ]}
            />
          </Row>
          <Row label="Not measured">
            <Bullets
              small={false}
              items={["Answer quality.", "Energy.", "A device in a hand.", `Contexts past ${grouped(mtkRun.windowTokens)} tokens.`]}
            />
          </Row>
        </Rows>
      </Section>
    </Post>
  );
}
