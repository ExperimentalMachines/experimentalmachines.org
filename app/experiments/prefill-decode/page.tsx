import Go from "@/components/home/Go";
import { link } from "@/components/home/ui";
import PairingViews, { PrefillVaries } from "@/components/openweights/PairingViews";
import { Scroll, SwipeHint, grouped, label, slower, td, th, thNum } from "@/components/openweights/pd-parts";
import { from, to } from "@/components/research/KvFigures";
import { PhaseExplainer, type PhaseExample } from "@/components/research/PhaseExplainer";
import Post, { Figure, Findings, More, Note, postMetadata, Row, Rows, Section, Table } from "@/components/research/Post";
import { PhoneSpecs } from "@/components/research/ThreadFigures";
import {
  name,
  pairs,
  pdGate,
  pdHandoff,
  pdLinks,
  pdModels,
  pdNewTokens,
  pdNpuHard,
  pdPhone,
  pdRepeat,
  pdRepeatQ8,
  pdReplyTokens,
  pdSensors,
  pdSpecs,
  pdSpread,
  pdStall,
  pdStuck,
  pdThermal,
  pdTrigger,
  pdTurns,
  pdWarm,
  processors,
  npuHard,
  ranked,
  tied,
  type PdModel,
  type PdPair,
  type Processor,
} from "@/lib/prefill-decode";

const href = "/experiments/prefill-decode/";

export const metadata = postMetadata(
  href,
  "Eight models, one of them in two formats, on a warm Snapdragon 8 Elite Gen 5, each through every pairing of the processor that does prefill and the one that does decode, at the conversations' own reply lengths, with the phone's throttling measured beside them.",
);

const short = (m: PdModel) => `${m.name}${m.quant === "Q8_0" ? " Q8_0" : ""}`;
const range = (xs: number[], d = 1) => `${Math.min(...xs).toFixed(d)} to ${Math.max(...xs).toFixed(d)}`;
const andList = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
const words = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const best = pdModels.map((m) => ranked(m));
const gpuDecodeFastest = best.filter((r) => r[0].decode === "GPU").length;
const npuVsCpu = pdModels.map((m) => m.prefill[2].tokS / m.prefill[0].tokS);
const npuVsGpu = pdModels.map((m) => m.prefill[2].tokS / m.prefill[1].tokS);
const npuFirst = pdModels.map((m) => m.prefill[2].firstTokenMs);
const cpuFirst = pdModels.map((m) => m.prefill[0].firstTokenMs / 1000);
const coolCells = pdModels.flatMap((m) =>
  pairs(m)
    .filter((p) => p.cell.coolStart)
    .map((p) => ({ m, p })),
);
const compared = pdModels.flatMap((m) => pairs(m).filter((p) => !p.cell.coolStart));
const shares = compared.map((p) => 100 * p.cell.decodeShare);
// Decode's share of the time in each model's fastest pairing.
const bestShares = best.map((r) => 100 * r[0].cell.decodeShare);
const cpuStep = pdModels.map((m) => m.cpuStepMs);
// How much longer CPU only took than each model's fastest pairing, in percent, rounded as the table shows it.
const cpuOnly = pdModels.map((m, k) => Math.round(100 * (m.cells[0][0].seconds / best[k][0].cell.seconds - 1)));
// Of that gap, the share that was reading the prompt (everything but decode: prompt, first token, handoff);
// the decoder, stalls included, was the rest.
const readShare = pdModels.map((m, k) => {
  const c = m.cells[0][0];
  const t = best[k][0].cell;
  return (100 * (c.seconds * (1 - c.decodeShare) - t.seconds * (1 - t.decodeShare))) / (c.seconds - t.seconds);
});
// The phones that appear in the results.
const phoneIds = [...new Set(pdModels.flatMap((m) => m.cells.flat().map((c) => c.phone)))].sort();

// The GPU's pooled decode rate against the slower of the other two, in percent below it; within 5%
// is called level.
const gpuGap = (m: PdModel) => 100 * (1 - m.decode[1].tokS / Math.min(m.decode[0].tokS, m.decode[2].tokS));
const slowerOther = (m: PdModel) => (m.decode[0].tokS <= m.decode[2].tokS ? "CPU" : "NPU");
const gpuSlowest = pdModels.filter((m) => gpuGap(m) >= 5);
const gpuLevel = pdModels.filter((m) => gpuGap(m) < 5);

// Which processor decoded in each model's fastest pairing, and where the next pairing with the same
// prefill is within 1%.
const writers = best.map((r, k) => {
  const [a, b] = r;
  const tie = b.prefill === a.prefill && tied(pdModels[k], b.cell);
  return {
    model: pdModels[k],
    decode: a.decode,
    tie,
    gap: 100 * (b.cell.seconds / a.cell.seconds - 1),
  };
});

// Next-best pairings close behind the fastest but not tied: one run each may not hold their order.
const close = best
  .map((r, k) => ({ m: pdModels[k], gap: r[1].cell.seconds / r[0].cell.seconds - 1, cell: r[1].cell }))
  .filter((x) => !tied(x.m, x.cell) && x.gap < 0.05);
const repeatSpread = 100 * (Math.max(...pdRepeat.seconds) / Math.min(...pdRepeat.seconds) - 1);

// Qwen3 1.7B in its two formats: did the same pairing win both?
const qwen17 = ["Q4_0", "Q8_0"].map((q) => pdModels.find((m) => m.name === "Qwen3 1.7B" && m.quant === q)!);
const sameTop = name(ranked(qwen17[0])[0]) === name(ranked(qwen17[1])[0]);

// Every compared pairing in which CPU decode got stuck, model by model.
const stops = pdModels.flatMap((m) =>
  pairs(m)
    .filter((p) => !p.cell.coolStart && p.cell.frozenSeconds > 0)
    .map((p) => ({ m, p })),
);
const stuckShares = stops.map(({ p }) => (100 * p.cell.frozenSeconds) / p.cell.seconds);
const pct = (x: number) => (x < 0.5 ? "under 1%" : `${Math.round(x)}%`);

// If a fix won back the same share of stuck time in every pairing, would a model's fastest change?
const couldFlip = pdModels.flatMap((m, k) => {
  const top = best[k][0];
  const same = (p: { prefill: string; decode: string }) => p.prefill === top.prefill && p.decode === top.decode;
  const need = pairs(m)
    .filter((p) => !p.cell.coolStart && !same(p) && p.cell.frozenSeconds > top.cell.frozenSeconds)
    .map((p) => ({
      p,
      share: (p.cell.seconds - top.cell.seconds) / (p.cell.frozenSeconds - top.cell.frozenSeconds),
    }))
    .filter((x) => x.share < 1)
    .sort((a, b) => a.share - b.share);
  return need.length ? [{ m, ...need[0] }] : [];
});

// The explainer's worked example: one model with both phases on the CPU, where no handoff sits in the
// time. Per turn, the tokens read are the prefill rate times the time not spent decoding (which also holds
// the first token's step, hence "about"), and the tokens written are the decode rate times the decode time.
const phaseModel = qwen17[0];
const phaseCell = phaseModel.cells[0][0];
const phaseExample: PhaseExample = {
  where: `${phaseModel.name} ${phaseModel.quant} with both phases on the warm phone's CPU`,
  prefillTokS: phaseCell.prefillTokS,
  decodeTokS: phaseCell.decodeTokS,
  promptTokens: (phaseCell.prefillTokS * phaseCell.seconds * (1 - phaseCell.decodeShare)) / pdTurns,
  replyTokens: (phaseCell.decodeTokS * phaseCell.seconds * phaseCell.decodeShare) / pdTurns,
  decodeShare: phaseCell.decodeShare,
};

// The cells a log places under the hard throttle during NPU decode: the 2 s log's first, then the 10 s log's.
const hard10 = pdNpuHard.filter((h) => h.log === "10 s");
const hard10Models = [...new Set(hard10.map((h) => h.name))];
const allThree = hard10Models.every((n) => hard10.filter((h) => h.name === n).length === 3);

// A pairing's marks in the fastest table, as in the matrices: * CPU decode got stuck, † the hard throttle was on
// during some of its NPU-decode turns.
function Marks({ m, p }: { m: PdModel; p: PdPair }) {
  const h = npuHard(m, p.prefill, p.decode);
  return (
    <>
      {p.cell.frozenSeconds > 0 && (
        <>
          <span aria-hidden>*</span>
          <span className="sr-only">, including {Math.round(p.cell.frozenSeconds)} s with decode stuck</span>
        </>
      )}
      {h && (
        <>
          <span aria-hidden>†</span>
          <span className="sr-only">, the hard throttle on during {h.turns} of its NPU-decode turns</span>
        </>
      )}
    </>
  );
}

// The hard-throttle log of 3 November, summed up here; the table itself is in the stall post.
const cpuEvents = pdStall.events.filter((e) => e.decode === "CPU");
const npuEvents = pdStall.events.filter((e) => e.decode === "NPU");

// The two throttles, defined first and then what each does to each processor, one line each. The measured
// detail behind each line is under Every number.
const steps: { title: string; rows: [string, React.ReactNode][] }[] = [
  {
    title: "Soft throttle",
    rows: [
      ["Turns on", "Within 1 to 7 minutes of heavy work, with no single trigger found (the CPU's sensors read about 70 to 105 °C when it appeared). It can flicker before it settles."],
      ["Turns off", "Within about 10 minutes after heavy work stops: the one time it was checked, the GPU cap was gone 8.2 minutes after a run and the CPU ceilings were full at 9.6."],
      ["CPU", "Clock ceilings cut about in half, from 3.63 to 1.90 GHz on six cores and 4.61 to 2.23 GHz on two: decode about 21% slower."],
      ["GPU", "Clock capped at 578 MHz, from 1.2 GHz: prompt reading about half as fast."],
      ["NPU", "No cap seen: an NPU-only pairing repeated within 1% with it on and off."],
    ],
  },
  {
    title: "Hard throttle",
    rows: [
      ["Turns on", `When the board sensor reaches ${pdTrigger.onC} °C, on top of the soft throttle.`],
      ["Turns off", `Below ${pdTrigger.offC} °C, usually about a minute later. In between it keeps its last state, so it does not flicker.`],
      [
        "CPU",
        `Six of its eight cores paused, leaving two. With 6 threads, decode nearly stopped: ${pdStuck.tokensPerMinute[0]} to ${pdStuck.tokensPerMinute[1]} tokens a minute, single steps up to ${Math.round(pdStuck.tokenSeconds[1])} s.`,
      ],
      ["GPU", "Its cap stayed at 578 MHz, with little or no extra slowdown."],
      ["NPU", "Decode slowed to about half to two thirds of its speed, never stuck."],
    ],
  },
];

// Every number's line for each processor: only what the figure above leaves out (the rates, the hand-set
// checks, the cores left, the NPU's clock). The figures and their sources are pdThrottle and the comments
// above it in lib/prefill-decode.ts; the cooling gate behind the hand-set checks is in the note after them.
const measured: Record<Processor, { soft: string; hard: string }> = {
  CPU: {
    soft: "Decode 21% slower (17.1 to 13.6 tok/s), steady. The same ceilings set by hand left decode at 80% to 83% of its rate with no ceiling set.",
    hard: "6 of its 8 cores paused, leaving cores 0 and 1 (going by the switches' names).",
  },
  GPU: {
    soft: "Prefill about half as fast (202 to 105 tok/s). The same cap set by hand left decode at 64% to 77% of uncapped, close to what the thermal cap gave on a hot phone.",
    hard: "Little or no extra slowdown: pausing the CPU cores by hand cut GPU decode by at most 1.6% among the turn medians, and no prefill slowdown was found.",
  },
  NPU: {
    soft: "No visible limit; its clock cannot be read.",
    hard: "Slowed. Decode at about half to two thirds of its speed at the median.",
  },
};

export default function PrefillDecode() {
  const ties = writers.filter((w) => w.tie);
  const stall = (text: string, hash = "") => (
    <Go href={`/experiments/decode-stall/${hash}`} className={link}>
      {text}
    </Go>
  );
  const npuWriters = writers.filter((w) => w.decode === "NPU" && !w.tie);
  const cpuWriters = writers.filter((w) => w.decode === "CPU" && !w.tie);
  const hard = pdNpuHard[0];
  return (
    <Post
      href={href}
      sources={[
        { label: "The report", href: pdLinks.report },
        { label: "Its raw results", href: pdLinks.results },
        { label: "OpenWeights", href: "/openweights/" },
      ]}
      sourcesNote="The tables are generated from the raw results in the OpenWeights repository; the heat readings come from the phone and are recorded in the report."
      related={["/experiments/decode-stall/", "/experiments/8-elite-dimensity/", "/experiments/latency/"]}
    >
      <Section id="phases" title="Reading the prompt, writing the reply">
        <Figure
          id="explainer"
          title="Prefill and decode"
          lede="Every reply has two phases, and they load the phone in different ways."
          note={`The example's token counts are averages over its ${pdTurns} turns.`}
        >
          <PhaseExplainer example={phaseExample} pairing />
        </Figure>
        <Rows>
          <Row label="Pairing">
            Each model ran all nine pairings of CPU, GPU and NPU. CPU → NPU means prefill on the CPU and decode on the NPU. All of it ran in llama.cpp, the engine that runs
            the model.
          </Row>
          <Row label="The models">
            Eight models of 0.6 to 4 billion parameters (the B in their names), the numbers a model computes with, so a bigger one does more work per token. All ran in Q4_0, 4
            bits a number; Qwen3 1.7B also ran in Q8_0, 8 bits, so the tables have nine rows.
          </Row>
          <Row label="A warm phone">
            Within minutes of heavy work the phone slows itself to limit heat, which is called throttling. In its soft throttle the CPU and GPU run at about half their top clock
            and the NPU is not capped. Every pairing compared started in it, as a long chat would.
          </Row>
          <Row label="The hard throttle">
            When a sensor on the board reaches {pdTrigger.onC} °C, the phone also stops using six of the CPU&apos;s eight cores, until the board cools below {pdTrigger.offC} °C.
          </Row>
        </Rows>
      </Section>

      <Section id="findings" title="What we found">
        <Findings
          items={[
            {
              headline: "The NPU read the prompt fastest, on every model",
              line: (
                <>
                  {range(npuVsCpu)} times as fast as the CPU and {range(npuVsGpu)} times as fast as the GPU, on a warm phone where the CPU and GPU ran at about half their top
                  clock and the NPU did not. The first token of the reply came after {Math.round(Math.min(...npuFirst))} to {Math.round(Math.max(...npuFirst))} ms, against{" "}
                  {range(cpuFirst)} s on the CPU.
                </>
              ),
            },
            {
              headline: "Writing the reply is most of the time",
              line: (
                <>
                  Decode took {range(bestShares)}% of the time in each model&apos;s fastest pairing, and never under {Math.floor(Math.min(...shares))}% even where the slow CPU
                  read the prompt. So the decoder matters more than the prefill processor.
                </>
              ),
            },
            {
              headline: gpuDecodeFastest === 0 ? "Decode on the NPU or the CPU, never the GPU" : "Decode on the NPU or the CPU",
              line: (
                <>
                  The NPU decoded in the fastest pairing on {npuWriters.length} of the {pdModels.length}, the CPU on {andList(cpuWriters.map((w) => short(w.model)))}
                  {ties.length > 0 && <>, and on {andList(ties.map((w) => short(w.model)))} the two tied, {andList(ties.map((w) => `${w.gap.toFixed(1)}%`))} apart</>}. The GPU,
                  through llama.cpp&apos;s OpenCL code, decoded slowest on {gpuSlowest.length}
                  {gpuLevel.length > 0 && (
                    <>
                      {" "}
                      and within {andList(gpuLevel.map((m) => `${gpuGap(m).toFixed(1)}% of the ${slowerOther(m)} on ${short(m)}`))}
                    </>
                  )}
                  .
                </>
              ),
            },
            {
              headline: `All on the CPU took ${Math.min(...cpuOnly)}% to ${Math.max(...cpuOnly)}% longer`,
              line: (
                <>
                  The NPU&apos;s far faster reading adds up to a modest gain: CPU only took {Math.min(...cpuOnly)}% to {Math.max(...cpuOnly)}%
                  longer than each model&apos;s fastest pairing. Faster reading made {Math.round(Math.min(...readShare))}% to {Math.round(Math.max(...readShare))}% of that gap;
                  the decoder, stalls included, the rest.
                </>
              ),
            },
            {
              headline: "In the hard throttle, CPU decode stalled",
              line: (
                <>
                  llama.cpp&apos;s 6 threads, left on two cores, nearly stopped decoding, which cost up to {Math.round(Math.max(...stuckShares))}% of a CPU-decode pairing&apos;s time. Why, and the app&apos;s fix:{" "}
                  {stall("Why CPU decode stalls when a phone throttles")}.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="results" title="The results">
        <Figure
          id="phone"
          centerNote
          title={`${capital(words[phoneIds.length])} phones of one kind: Qualcomm's reference design for the Snapdragon 8 Elite Gen 5`}
          note="Core types and top clocks from the phones' CPU registers and clock limits."
        >
          <PhoneSpecs phones={[{ ...pdSpecs[0], used: `Phones ${phoneIds[0]} to ${phoneIds.at(-1)}: every run in this post` }]} throttle={false} />
        </Figure>

        <Figure
          id="fastest"
          title="The fastest pairing for each model"
          lede={`Total time for the same ${pdTurns} conversation turns. Beside it, how much longer the other pairings took.`}
          note={
            <>
              Hybrids swap some of a model&apos;s costly attention layers for lighter ones. A tie is within 1% of the fastest, too close for one run to call. *: CPU decode got stuck in some turns; †: the hard throttle was on
              during some of its NPU-decode turns (see Limits).
              {coolCells.length > 0 && ` ${andList(coolCells.map(({ m, p }) => `${short(m)}'s ${name(p)}`))}, which started cool, is left out.`}
            </>
          }
        >
          <SwipeHint />
          <Scroll label="The fastest pairing for each model">
            <table className="w-full min-w-[44rem] text-sm tabular-nums">
              <thead>
                <tr className="align-bottom">
                  <th className={th}>Model</th>
                  <th className={th}>Fastest</th>
                  <th className={thNum}>Its time</th>
                  <th className={thNum}>Next best</th>
                  <th className={thNum}>CPU only</th>
                  <th className={`${thNum} pr-0`}>Slowest</th>
                </tr>
              </thead>
              <tbody>
                {pdModels.map((m, k) => {
                  const r = best[k];
                  const top = r[0].cell.seconds;
                  const cpu = m.cells[0][0];
                  const last = r.at(-1)!;
                  return (
                    <tr key={`${m.name}${m.quant}`} className="border-t border-rule align-top">
                      <th scope="row" className="py-3 pr-4 text-left font-medium">
                        {label(m)}
                      </th>
                      <td className="whitespace-nowrap py-3 pr-4 font-medium text-blue-deep">{name(r[0])}</td>
                      <td className={`${td} whitespace-nowrap`}>
                        {grouped(top)} s<Marks m={m} p={r[0]} />
                      </td>
                      <td className={`${td} whitespace-nowrap`}>
                        {name(r[1])}
                        <Marks m={m} p={r[1]} />, {slower(r[1].cell.seconds, top)}
                        {tied(m, r[1].cell) && ", tie"}
                      </td>
                      <td className={td}>{slower(cpu.seconds, top)}</td>
                      <td className="whitespace-nowrap py-3 text-right">
                        {name(last)}, {slower(last.cell.seconds, top)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Scroll>
        </Figure>

        <Figure
          id="prompt"
          title={`The NPU read the prompt ${range(npuVsCpu)} times as fast as the CPU`}
          lede="Prompt tokens read a second on the NPU, as a multiple of the CPU's and the GPU's, each pooled over that processor's three pairings; and the median wait for the first token of the reply."
        >
          <Scroll label="Prompt reading and first token, model by model">
            <table className="w-full max-w-3xl text-sm tabular-nums">
              <thead>
                <tr className="align-bottom">
                  <th rowSpan={2} className={`${th} align-bottom`}>
                    Model
                  </th>
                  <th colSpan={2} scope="colgroup" className="pb-1 pr-4 text-right text-xs font-normal text-ink-soft">
                    NPU against
                  </th>
                  <th colSpan={2} scope="colgroup" className="pb-1 text-right text-xs font-normal text-ink-soft">
                    First token, median
                  </th>
                </tr>
                <tr className="align-bottom">
                  <th scope="col" className={thNum}>
                    CPU
                  </th>
                  <th scope="col" className={thNum}>
                    GPU
                  </th>
                  <th scope="col" className={thNum}>
                    NPU
                  </th>
                  <th scope="col" className={`${thNum} pr-0`}>
                    CPU
                  </th>
                </tr>
              </thead>
              <tbody>
                {pdModels.map((m, k) => (
                  <tr key={`${m.name}${m.quant}`} className="border-t border-rule align-top">
                    <th scope="row" className="py-3 pr-4 text-left font-medium">
                      {label(m)}
                    </th>
                    <td className={`${td} font-medium text-blue-deep`}>{npuVsCpu[k].toFixed(1)}×</td>
                    <td className={td}>{npuVsGpu[k].toFixed(1)}×</td>
                    <td className={`${td} whitespace-nowrap`}>{Math.round(m.prefill[2].firstTokenMs)} ms</td>
                    <td className="whitespace-nowrap py-3 text-right">{(m.prefill[0].firstTokenMs / 1000).toFixed(1)} s</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Scroll>
          <PrefillVaries />
        </Figure>

        <Figure
          id="split"
          title="Where the time went"
          lede="Each model's total with both phases on the CPU, against its fastest pairing, split into reading the prompt and writing the reply. Each pair of bars is drawn to its own model's CPU-only time."
          note={
            <>
              Writing the reply took {range(compared.filter((p) => p.prefill === "CPU").map((p) => 100 * p.cell.decodeShare))}% of the time where the CPU read the prompt and{" "}
              {range(compared.filter((p) => p.prefill === "NPU").map((p) => 100 * p.cell.decodeShare))}% where the NPU did. Reading includes the first token and, where two processors share the work, the handoff between them.
            </>
          }
        >
          <ul className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-ink-soft">
            <li>
              <span aria-hidden className="mr-1.5 inline-block h-3 w-3 rounded-[3px] align-[-1px]" style={{ backgroundColor: from }} />
              Reading the prompt
            </li>
            <li>
              <span aria-hidden className="mr-1.5 inline-block h-3 w-3 rounded-[3px] align-[-1px]" style={{ backgroundColor: to }} />
              Writing the reply
            </li>
          </ul>
          <div className="mt-6 grid gap-x-12 gap-y-6 md:grid-cols-2 xl:grid-cols-3">
            {pdModels.map((m, k) => {
              const cpu = m.cells[0][0];
              const top = best[k][0];
              const bars = [
                { label: "CPU only", cell: cpu },
                { label: name(top), cell: top.cell },
              ];
              return (
                <div key={`${m.name}${m.quant}`} className="min-w-0">
                  <p className="text-sm font-medium">{label(m)}</p>
                  {bars.map((b) => (
                    <div key={b.label} className="mt-2 grid grid-cols-[5.5rem_minmax(0,1fr)_3.5rem] items-center gap-2 text-xs">
                      <span className="whitespace-nowrap text-ink-soft">{b.label}</span>
                      <span
                        className="flex h-4 overflow-hidden rounded-sm"
                        style={{ width: `${(100 * b.cell.seconds) / cpu.seconds}%` }}
                        role="img"
                        aria-label={`${b.label}: ${grouped(b.cell.seconds)} s, ${(100 * (1 - b.cell.decodeShare)).toFixed(1)}% reading the prompt`}
                      >
                        <span style={{ width: `${100 * (1 - b.cell.decodeShare)}%`, backgroundColor: from }} />
                        <span style={{ width: `${100 * b.cell.decodeShare}%`, backgroundColor: to }} />
                      </span>
                      <span className="text-right tabular-nums">{grouped(b.cell.seconds)} s</span>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </Figure>

        <Figure id="matrices" title="Every pairing, model by model">
          {/* The rates section used to have its own anchor; links to it land here. */}
          <div id="processors" className="scroll-mt-28 lg:scroll-mt-16">
            <PairingViews />
          </div>
        </Figure>

        <Figure
          id="heat"
          title="The phone throttles itself in two steps"
          lede="What turns each step on and off, and what it does to each processor. The hard throttle came and went during the pairings."
          note={
            <>
              The processors share heat, so the board sensor warms whichever one works. The hottest processor read {Math.round(pdWarm.gateC[0])} to{" "}
              {Math.round(pdWarm.gateC[1])} °C as each pairing started, and the CPU up to {Math.round(pdWarm.maxC.cpu)} °C during. The measurements behind each line are under
              Every number.
            </>
          }
        >
          <div className="grid gap-x-12 gap-y-10 lg:grid-cols-2">
            {steps.map((s) => (
              <div key={s.title} className="min-w-0">
                <h3 className="display text-xl">{s.title}</h3>
                <div className="mt-4">
                  <Rows>
                    {s.rows.map(([k, v]) => (
                      <Row key={k} label={k}>
                        {v}
                      </Row>
                    ))}
                  </Rows>
                </div>
              </div>
            ))}
          </div>
        </Figure>

        <Figure
          id="stuck"
          title="Time spent in stuck CPU decode steps, pairing by pairing"
          lede={`Stuck means a decode step over half a second, against a median CPU step of ${Math.min(...cpuStep)} to ${Math.max(...cpuStep)} ms.`}
          note={
            <>
              The stuck time stays in the totals, because a user would wait through it.{" "}
              {couldFlip.length === 0
                ? "Even with all of it won back, no model's fastest pairing would change."
                : `Even with all of it won back, only ${andList(couldFlip.map((x) => `${short(x.m)}'s fastest pairing would change, to ${name(x.p)}, once more than about ${Math.round(100 * x.share)}% of the stuck time was won back`))}.`}
            </>
          }
        >
          <Scroll label="What it cost each pairing">
            <table className="w-full text-sm tabular-nums">
              <thead>
                <tr className="align-bottom">
                  <th className={th}>Model</th>
                  <th className={th}>Pairing</th>
                  <th className={thNum}>Time stuck</th>
                  <th className={thNum}>Turns stuck</th>
                  <th className={`${thNum} pr-0`}>Longest step</th>
                </tr>
              </thead>
              <tbody>
                {stops.map(({ m, p }) => (
                  <tr key={`${m.name}${m.quant}${name(p)}`} className="border-t border-rule align-top">
                    <th scope="row" className="py-3 pr-4 text-left font-medium">
                      {label(m)}
                    </th>
                    <td className="whitespace-nowrap py-3 pr-4">{name(p)}</td>
                    <td className={td}>
                      <span className="block whitespace-nowrap">{p.cell.frozenSeconds.toFixed(1)} s</span>
                      <span className="block text-xs text-ink-soft">{pct((100 * p.cell.frozenSeconds) / p.cell.seconds)} of its time</span>
                    </td>
                    <td className={`${td} whitespace-nowrap`}>
                      {p.cell.stopTurns} of {pdTurns}
                    </td>
                    <td className="whitespace-nowrap py-3 text-right">{p.cell.longestStopSeconds.toFixed(1)} s</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Scroll>
        </Figure>

        <More
          id="numbers"
          title="Every number"
          summary="How the stuck turns went, what the hard throttles did, the throttle measurements and where they come from, and the readings behind them"
        >
          <Note>
            {pdStuck.turns} of the CPU-decode turns got stuck.{" "}
            {pdStuck.single.length > 0
              ? `In ${pdStuck.turns - pdStuck.single.length} of them decode crawled through one unbroken stretch`
              : "In each, decode crawled through one unbroken stretch"}{" "}
            of {Math.round(pdStuck.stretchSeconds[0])} to {Math.round(pdStuck.stretchSeconds[1])} seconds, producing {pdStuck.tokensInStretch[0]} to {pdStuck.tokensInStretch[1]}{" "}
            tokens, then went back to normal.
            {pdStuck.single.length === 1 && ` The other had one slow step of ${pdStuck.single[0]} s.`}
            {pdStuck.single.length > 1 && ` The other ${pdStuck.single.length} each had one slow step, of ${pdStuck.single.join(" and ")} s.`} No NPU decode step took over half a
            second, and the GPU&apos;s slow steps late in long conversations are its normal pace.
          </Note>
          <Note>
            A log taken every 2 seconds on 3 November caught {words[pdStall.events.length]} hard throttles. In each of the {words[cpuEvents.length]} that came while the CPU was
            decoding, decode was stuck for that same minute, to within a few seconds.
            {npuEvents.length === 1 && hard && (
              <>
                {" "}
                In the one that came during NPU decode, {hard.name} {hard.quant}&apos;s {hard.prefill} → {hard.decode}, the NPU kept going, slower.
              </>
            )}{" "}
            The log itself is in {stall("the stall post's Every number", "#numbers")}. A fourth phone (D) logged {pdStall.phoneD.events} more at the same switch points (
            {pdStall.phoneD.onC[0].toFixed(1)} to {pdStall.phoneD.onC[1].toFixed(1)} °C on, {pdStall.phoneD.offC[0].toFixed(1)} to {pdStall.phoneD.offC[1].toFixed(1)} °C off).
            Earlier runs, logged every 10 seconds, agree: on Qwen3 4B and Llama 3.2 3B every stuck step fell in a turn with the hard throttle on. Hard throttles lasted{" "}
            {pdThermal.stretchMinutes[0]} to {pdThermal.stretchMinutes[1]} minutes.
          </Note>
          <div>
            <Note>The measurements behind each throttle line. Rates are in tokens a second (tok/s).</Note>
            <div className="mt-4">
              <Rows>
                {processors.map((k) => (
                  <Row key={k} label={k}>
                    <span className="block">
                      <span className="text-ink">Soft throttle:</span> {measured[k].soft}
                    </span>
                    <span className="mt-2 block">
                      <span className="text-ink">Hard throttle:</span> {measured[k].hard}
                    </span>
                  </Row>
                ))}
              </Rows>
            </div>
          </div>
          <Note>
            Where the throttle figures come from. The soft throttle&apos;s first CPU decode figure and its GPU prefill figure compare nine matched Qwen3 4B turns on phone C. Its
            second CPU figure, its GPU decode figure and the GPU&apos;s hard-throttle figure come from three repeated Qwen3 4B turn positions on phone B on 8 and 9 November, each
            cap or pause set by hand after a cooling gate, against the same turns without it; the hand-set pause left the throttle&apos;s other switches, kgsl and cdsp, off. The
            NPU&apos;s hard-throttle figures compare the same turns run with and without it: two thirds on Qwen3 4B and Llama 3.2 3B, about half on Qwen3 1.7B. The CPU&apos;s
            hard-throttle figures are what its stuck turns did.
          </Note>
          <Note>
            The heat the processors share, Llama 3.2 3B: with only the CPU working, the NPU&apos;s sensors read {pdSpread.cpuOnlyNpuC} °C; with the NPU doing nearly all the work,
            the CPU&apos;s read {pdSpread.npuOnlyCpuC} °C. At every compared turn&apos;s start and end the GPU cap read 578 MHz, and the CPU ceilings read 1.90 and 2.23 GHz on{" "}
            {grouped(pdWarm.cpuCeilingTurns)} of {grouped(pdWarm.turns)} turns (lower still on the rest).
          </Note>
          <div>
            <Table label="What we read" head={["Reading", "What it is", "What it tells us"]} rows={pdSensors.map((s) => [s.sensor, s.what, s.use])} min="40rem" />
            <div className="mt-6 [&_code]:text-[0.9em]">
              <Rows>
                <Row label="CPU">
                  Temperature zones <code>cpu-0-*</code> and <code>cpu-1-*</code>, clock ceiling <code>scaling_max_freq</code>, core pauses <code>thermal-pause-C0</code> and{" "}
                  <code>thermal-pause-3C</code>
                </Row>
                <Row label="GPU">
                  Temperature zones <code>gpuss-*</code>, clock cap <code>thermal_pwrlevel</code>, throttle switch <code>kgsl</code>
                </Row>
                <Row label="NPU">
                  Temperature zones <code>nsphvx-*</code> and <code>nsphmx-*</code>, slowdown <code>cdsp</code>
                </Row>
                <Row label="Board">
                  The XO thermistor <code>sys-therm-0</code>, named <code>pmk8850_xo_therm</code> in the device tree
                </Row>
              </Rows>
            </div>
          </div>
        </More>
      </Section>

      <Section id="method" title="How we ran it">
        <Rows>
          <Row label="Phones">
            Phones {phoneIds[0]} to {phoneIds.at(-1)}, {pdPhone.dates}. Each model ran all nine pairings on one phone, in one run, in a shuffled order.
          </Row>
          <Row label="Runtime">
            llama.cpp {pdPhone.llamacpp} with its CPU, OpenCL (GPU) and Hexagon (NPU) backends in one process, 6 CPU threads. When prefill and decode run on different processors,
            the conversation state is copied across every turn. The totals include that handoff: copying the state took a median {pdHandoff.medianMs[0]} to{" "}
            {Math.round(pdHandoff.medianMs[1])} ms a turn, depending on the pairing, and at most {pdHandoff.maxCellS} s, or {pdHandoff.maxSharePct}%, of any pairing&apos;s time.
          </Row>
          <Row label="Models">
            Qwen3 0.6B, 1.7B and 4B; Gemma 3 1B; Llama 3.2 1B and 3B; LFM2.5 1.2B and 2.6B, all in Q4_0, the format all three backends speed up. Qwen3 1.7B&apos;s two builds ran
            on different phones, so their seconds do not compare{sameTop ? ", but the same pairing won both" : ""}. The LFM2.5 models are hybrids, in Liquid AI&apos;s own builds.
          </Row>
          <Row label="Conversations">
            Nine from WildChat-1M, UltraChat 200k and Daring-Anteater, {pdTurns} turns in all. Each turn&apos;s prefill covers only its new tokens, {pdNewTokens[0]} to{" "}
            {grouped(pdNewTokens[1])} depending on the model.
          </Row>
          <Row label="Same work everywhere">
            Each turn decodes as many tokens as the dataset&apos;s reply ({pdReplyTokens.median} at the median, up to {grouped(pdReplyTokens.max)}, counted by Qwen3) and the next
            continues from the dataset&apos;s history, so all nine pairings do the same work.
          </Row>
          <Row label="Cooling gate, warm starts">
            Before each pairing the benchmark waited up to {pdGate.maxS / 60} minutes for all three processors to read {pdGate.limitC} °C or less and the soft throttle to lift.
            A pairing that passed the gate started cool, with full clocks for its first minutes, so it is left out.
          </Row>
          <Row label="Cool starts rerun">
            LFM2.5 1.2B and Qwen3 1.7B Q4_0 were run again after a warm-up pass, and Qwen3 4B&apos;s GPU → CPU again on phone D.
            {coolCells.length > 0 && ` ${andList(coolCells.map(({ m, p }) => `${short(m)}'s ${name(p)}`))} started cool; it is shown with a dashed border.`}
          </Row>
        </Rows>
      </Section>

      <Section id="limits" title="Limits">
        <div id="tilt" className="scroll-mt-28 lg:scroll-mt-16">
          <Rows>
            <Row label="One order">
              Each pairing in the matrix ran once and inherits the heat of the ones before it; the hard throttle lands on whichever is running. Three cells were also run
              earlier on the same phone. {pdRepeat.name}&apos;s {pdRepeat.prefill} → {pdRepeat.decode} came within {repeatSpread.toFixed(1)}% over three runs (
              {Math.min(...pdRepeat.seconds)} to {Math.max(...pdRepeat.seconds)} s), and {pdRepeatQ8.name} {pdRepeatQ8.quant}&apos;s CPU → CPU within{" "}
              {(100 * (Math.max(...pdRepeatQ8.cpu) / Math.min(...pdRepeatQ8.cpu) - 1)).toFixed(1)}% ({Math.min(...pdRepeatQ8.cpu)} and {Math.max(...pdRepeatQ8.cpu)} s). But its
              NPU → NPU took {pdRepeatQ8.npu[0]} s when it ran first and {pdRepeatQ8.npu[1]} s when it ran seventh,{" "}
              {Math.round(100 * (pdRepeatQ8.npu[1] / pdRepeatQ8.npu[0] - 1))}% apart, with NPU decode slowing late in the second. So the closest calls,{" "}
              {andList(close.map((x) => `${short(x.m)}'s +${Math.round(100 * x.gap)}%`))}, all between NPU-decode pairings, may not hold in a second run.
            </Row>
            <Row label="Within a model">Models ran on different phones and do different work per token, so seconds do not compare across models.</Row>
            <Row label="Against the CPU">
              6 threads in every pairing; the matrix was not rerun at another count. With the hard throttle set by hand, 2 threads did not get stuck where 6 and 4 did.
            </Row>
            <Row label="Against the GPU">
              One backend, OpenCL, capped at 578 MHz in every pairing compared. On Qwen3 4B the GPU&apos;s median decode step rose from {pdThermal.gpuStep4b.before} ms at 1,024 to
              1,535 tokens of context to {pdThermal.gpuStep4b.after} ms at 2,048 to 2,559; an uncapped probe slowed at later turns too, and the cause was not identified.
            </Row>
            <Row label="The NPU">
              One llama.cpp build; newer builds change its NPU backend. NPU decode also uses the CPU for the output layer and the embedding lookup, for a share not measured.
            </Row>
            {hard && (
              <Row label="The NPU, hard throttle">
                The logs place the hard throttle in {words[pdNpuHard.length]} compared pairings, marked †: {hard.name}{" "}
                {hard.quant}&apos;s {hard.prefill} → {hard.decode} ({hard.turns} turns, from the 2-second log), and {allThree ? "all three" : "some"} NPU-decode pairings of{" "}
                {andList(hard10Models)} ({Math.min(...hard10.map((h) => h.turns))} to {Math.max(...hard10.map((h) => h.turns))} turns each, from the 10-second log). The
                matrix&apos;s runs on phones A and B came before the logger started, so their NPU-decode cells are unmarked, not known to be clear.
              </Row>
            )}
            <Row label="One format">Q4_0 for all but one model. Other CPU formats were not tried.</Row>
            <Row label="Not measured">
              Energy, since the rack phones bypass their battery; a phone in a hand; a cold start; contexts past about 4,000 tokens; replies of the model&apos;s own length, or
              continuing from what it wrote; answer quality; memory for a split that keeps two copies of the model.
            </Row>
          </Rows>
        </div>
      </Section>
    </Post>
  );
}
