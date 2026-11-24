import { ChartCard, Duel, type DuelRow, PairBars, Seats, Swatch } from "@/components/research/Compare";
import Post, { Figure, Findings, More, Note, P, postMetadata, Row, Rows, Section, Table } from "@/components/research/Post";
import {
  gpu70b,
  gpu70bBf16,
  gpu8bPrefill,
  gpuBalanced,
  gpuCapacityGb,
  gpuEnergy,
  gpuKv,
  gpuLinks,
  gpuMachines,
  gpuMoe,
  gpuSheet,
  gpuTail,
  gpuTraining,
  gpuWinners,
} from "@/lib/hardware-studies";

const href = "/experiments/mi300x-h200/";

export const metadata = postMetadata(href);

// The machines' colours as Compare draws them: the MI300X cobalt, the H200 orange. Weights and the rest of memory are
// ink at two strengths, so only the KV cache carries a machine's colour.
const cobalt = "#2b44e6";
const orange = "#d9480f";
const weightsInk = "color-mix(in srgb, var(--color-ink) 32%, transparent)";
const restInk = "color-mix(in srgb, var(--color-ink) 10%, transparent)";

const times = (r: number) => `${r.toFixed(2)}×`;
const pct = (v: number) => `${Math.round(v * 100)}%`;
const num = (v: number, digits = 0) => v.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
const gib = (gb: number) => (gb * 1e9) / 2 ** 30;
// "H200 1.12×" as the margin alone.
const margin = (s: string) => s.split(" ")[1];
// The KV cache tokens some requests hold once their replies are written, with 1k read as 1,024 tokens and rounded to
// ten thousand, so reading 1k as 1,000 gives the same figure.
const cacheFor = (requests: number, kIn: number, kOut: number) => Math.round((requests * (kIn + kOut) * 1024) / 1e4) * 1e4;

// Training and energy ratios from the two readings, not the report's rounding (it gives eager as 1.32×; it is 1.315).
const training = gpuTraining.map((r) => ({ ...r, ratio: r.h200 / r.mi300x }));
const [eager, compiled] = training;
const energyLead = gpuEnergy.h200 / gpuEnergy.mi300x;

// The data sheet against the best measured result, with each GPU's measured share of its own listed peak.
const sheet = gpuSheet.map((s) => {
  const bandwidth = s.unit === "GB/s";
  const show = (v: number, digits: number) => (bandwidth ? `${num(v / 1000, digits)} TB/s` : `${num(v, 1)} TFLOP/s`);
  return {
    label: s.label,
    paper: s.paper,
    measured: s.measured,
    paperShown: s.paper.map((v) => show(v, 1)),
    measuredShown: s.measured.map((v) => show(v, 2)),
    share: [s.measured[0] / s.paper[0], s.measured[1] / s.paper[1]],
  };
});
const [bf16] = sheet;
const duelRow = (label: string, detail: string, a: number, b: number): DuelRow => {
  const ratio = Math.max(a, b) / Math.min(a, b);
  return { label, detail, who: a > b ? "a" : "b", ratio, shown: times(ratio) };
};
const ratioOf = (a: number, b: number) => Math.max(a, b) / Math.min(a, b);

// The 8B balanced sweep: within 2% counts as level, as the report does.
const balancedRows: DuelRow[] = gpuBalanced.map(([c, a, b, r]) => {
  const ratio = parseFloat(String(r));
  const detail = `MI300X ${num(Number(a))}, H200 ${num(Number(b))} output tokens a second`;
  return ratio <= 1.02
    ? { label: `Concurrency ${c}`, who: "tie", shown: `Tie, ${r}`, detail }
    : { label: `Concurrency ${c}`, who: Number(a) > Number(b) ? "a" : "b", ratio, shown: String(r), detail };
});

// The 70B sweep by shape, and where each shape first goes to the MI300X.
const shapes = [
  { key: "1k/1k", title: "Balanced: 1k tokens in, 1k out", k: [1, 1] },
  { key: "1k/8k", title: "Decode-heavy: 1k in, 8k out", k: [1, 8] },
  { key: "8k/1k", title: "Prefill-heavy: 8k in, 1k out", k: [8, 1] },
].map((s) => {
  const rows = gpu70b.filter((r) => r[0] === s.key);
  const flip = rows.findIndex((r) => r[4].startsWith("MI300X"));
  return { ...s, rows, before: flip > 0 ? rows[flip - 1][1] : 0, at: flip >= 0 ? rows[flip][1] : 0 };
});
const [balanced70, decode70] = shapes;
const mi300xBest = Math.max(...gpu70b.filter((r) => r[4].startsWith("MI300X")).map((r) => parseFloat(margin(r[4]))));
const at256 = (key: string) => gpu70b.find((r) => r[0] === key && r[1] === 256)!;
const shapeName = (key: string) => shapes.find((s) => s.key === key)!.title.split(":")[0];

// Who won what: the report's rows, then training in its two runs.
const winners: string[][] = [...gpuWinners, ...training.map((r) => [`Training, 8B, BF16, ${r.label.toLowerCase()}`, "H200", times(r.ratio)])];
const detailFor = (label: string) => {
  if (label.startsWith("gpt-oss")) return `${gpuMoe.at256} at concurrency 256`;
  if (label.startsWith("Llama 3.1 8B, prefill"))
    return `The MI300X's own output falls ${pct(1 - gpu8bPrefill.at256 / gpu8bPrefill.peak)} past ${gpu8bPrefill.peakAt} requests; at ${gpu8bPrefill.peakAt} the gap is ${gpu8bPrefill.leadAtPeak}`;
  if (label.startsWith("Llama 3.3 70B FP8, balanced")) return `${margin(at256("1k/1k")[4])} at concurrency 256`;
  return undefined;
};
const winnerRows: DuelRow[] = winners.map(([label, who, m]) => {
  const detail = detailFor(label);
  if (who === "Tie") return { label, who: "tie", shown: `Tie, ${m}`, detail };
  const side = who === "MI300X" ? "a" : "b";
  const ratio = parseFloat(m);
  if (Number.isNaN(ratio)) return { label, who: side, blocked: true, shown: `${who} only`, detail: m };
  return { label, who: side, ratio, shown: m, detail };
});

// Where each GPU's memory goes with Llama 3.3 70B FP8 loaded: the same weights, the KV cache vLLM reported, and the
// rest (the 10% vLLM leaves free, and its working space).
function Memory() {
  const weights = gib(gpuKv.weightsGb);
  const rows = [
    { name: "MI300X", total: gpuMachines.mi300x.gib, cache: gpuKv.mi300x.gib, color: cobalt },
    { name: "H200", total: gpuMachines.h200.gib, cache: gpuKv.h200.gib, color: orange },
  ];
  const top = Math.max(...rows.map((r) => r.total));
  return (
    <ChartCard>
      <ul className="space-y-6">
        {rows.map((r) => (
          <li key={r.name}>
            <p className="text-sm">
              <span className="font-medium">{r.name}</span>, {num(r.total, 1)} GiB in all
            </p>
            <div className="mt-2 flex h-7 overflow-hidden rounded-md" style={{ width: `${(r.total / top) * 100}%` }}>
              <span className="h-full" style={{ width: `${(weights / r.total) * 100}%`, backgroundColor: weightsInk }} />
              <span className="h-full border-l-2 border-white" style={{ width: `${(r.cache / r.total) * 100}%`, backgroundColor: r.color }} />
              <span className="h-full flex-1 border-l-2 border-white" style={{ backgroundColor: restInk }} />
            </div>
            <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs leading-5 text-ink-soft">
              <span className="inline-flex items-center gap-1.5">
                <Swatch color={weightsInk} />
                Weights, about {Math.round(weights)} GiB
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium text-ink">
                <Swatch color={r.color} />
                KV cache, {num(r.cache, 2)} GiB
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Swatch color={restInk} />
                The rest
              </span>
            </p>
          </li>
        ))}
      </ul>
    </ChartCard>
  );
}

export default function Gpus() {
  return (
    <Post
      href={href}
      sources={[
        { label: "The full report", href: gpuLinks.report },
        { label: "Methodology", href: gpuLinks.method },
        { label: "Code and raw results", href: gpuLinks.repo },
      ]}
    >
      <Section id="serving" title="How a GPU serves a model">
        <Figure
          id="memory"
          title="Where the memory goes on the 70B in FP8"
          lede={`A language model is billions of numbers, its weights: Llama 3.1 8B has 8 billion, Llama 3.3 70B has 70 billion. At 16 bits each (BF16) the 70B's weights take ${gpu70bBf16.weightsGb} GB, and at 8 bits (FP8) ${gpuKv.weightsGb} GB. vLLM loads them once and runs many requests at once; how many is the concurrency. It reads each request's prompt first (prefill), then writes the reply one token, a small piece of text, at a time (decode). Meanwhile each request keeps its text so far as numbers, its KV cache, in whatever memory the weights leave. When the cache is full, new requests wait. The bars show memory as each GPU reports it, in GiB (1 GiB is ${(2 ** 30 / 1e9).toFixed(2)} GB).`}
          note="The rest is the 10% of memory vLLM leaves free, and its working space."
        >
          <Memory />
        </Figure>
        <P>
          The serving tests use three shapes of request: balanced, 1k (about a thousand) tokens in and 1k out; decode-heavy, 1k in and 8k out; and prefill-heavy, 8k in and 1k out. The
          third model, gpt-oss-120b, is a mixture-of-experts model: of its {gpuMoe.total} billion weights it uses about {gpuMoe.active} billion for each token.
        </P>
      </Section>

      <Section id="findings" title="What we found">
        <Findings
          items={[
            {
              headline: "The H200 measures faster despite a weaker data sheet",
              line: `The MI300X leads every line of its data sheet. Measured, the H200 did ${times(ratioOf(sheet[0].measured[0], sheet[0].measured[1]))} the BF16 matrix maths, ${times(ratioOf(sheet[1].measured[0], sheet[1].measured[1]))} the FP8 and read its memory ${times(ratioOf(sheet[2].measured[0], sheet[2].measured[1]))} as fast, because it reaches ${pct(bf16.share[1])} of its listed BF16 peak to the MI300X's ${pct(bf16.share[0])}.`,
            },
            {
              headline: "Where memory is no limit, the H200 serves faster",
              line: `On Llama 3.1 8B the H200 leads ${gpuBalanced.at(-1)![3]} with ${gpuBalanced.at(-1)![0]} requests at once, though one request alone is level. On gpt-oss-120b it leads ${gpuMoe.at1} answering one request, narrowing to ${gpuMoe.at256} at 256.`,
            },
            {
              headline: "Memory turns it around on the 70B under load",
              line: `Both GPUs hold the same ${gpuKv.weightsGb} GB of FP8 weights, leaving the MI300X ${gpuKv.advantage}× the KV cache. Once the requests in flight outgrow the H200's cache, the MI300X leads, by up to ${times(mi300xBest)}. Requests that are mostly long prompts still go to the H200.`,
            },
            {
              headline: "Only the MI300X can serve the 70B in BF16",
              line: `In BF16 the 70B's weights are ${gpu70bBf16.weightsGb} GB, about ${Math.round(gib(gpu70bBf16.weightsGb))} GiB. They load into the H200's ${gpuMachines.h200.gib} GiB, but vLLM then finds no memory for the KV cache and stops. The MI300X serves it, at ${gpu70bBf16.mi300x.at32} tokens a second with 32 requests.`,
            },
            {
              headline: "Training goes to the H200",
              line: `Training an 8-billion-weight model in BF16, the H200 processed ${times(eager.ratio)} the tokens a second running step by step, and ${times(compiled.ratio)} with the model compiled by torch.compile.`,
            },
          ]}
        />
      </Section>

      <Section id="results" title="The results">
        <Figure
          id="winners"
          title="The H200 wins most tests; the MI300X wins only on the 70B"
          lede="Each bar is one test, drawn toward the GPU that was faster and as long as its lead: output tokens a second for serving, tokens a second for training."
        >
          <Duel a="MI300X" b="H200" max={3} groups={[{ rows: winnerRows }]} />
        </Figure>

        <Figure
          id="paper"
          title="The MI300X leads on paper; the H200 leads when measured"
          lede="Matrix maths (GEMM, the core of a language model) in trillions of operations a second (TFLOP/s), and memory bandwidth, how fast a GPU reads its own memory (HBM). Data-sheet peaks are without sparsity."
          note={
            <>
              Attention, the other core step of a language model, was measured too and is the widest gap: the H200 is 2.0× to 2.8× faster in the forward pass serving
              uses, and 3.5× to 4.2× in training&apos;s backward pass (full report, section 3.3). Matrix maths shaped like decode reached {gpuMoe.decodePeak[0]}% of the MI300X&apos;s FP8 peak against {gpuMoe.decodePeak[1]}% on the H200 (section 3.1), which the
              report ties to gpt-oss-120b&apos;s {gpuMoe.at1} gap at one request.
            </>
          }
        >
          <Duel
            a="MI300X"
            b="H200"
            max={1.6}
            groups={[
              {
                title: "On paper",
                rows: [
                  ...sheet.map((s) => duelRow(s.label, `MI300X ${s.paperShown[0]}, H200 ${s.paperShown[1]}`, s.paper[0], s.paper[1])),
                  duelRow("Memory", `MI300X ${gpuCapacityGb[0]} GB, H200 ${gpuCapacityGb[1]} GB`, gpuCapacityGb[0], gpuCapacityGb[1]),
                ],
              },
              {
                title: "Measured: the best size or kernel tested",
                rows: sheet.map((s) =>
                  duelRow(
                    s.label,
                    `MI300X ${s.measuredShown[0]} (${pct(s.share[0])} of its listed peak), H200 ${s.measuredShown[1]} (${pct(s.share[1])})`,
                    s.measured[0],
                    s.measured[1],
                  ),
                ),
              },
            ]}
          />
        </Figure>

        <Figure
          id="load"
          title="On the 8B, the H200 leads as soon as requests share the GPU"
          lede="Llama 3.1 8B in BF16, balanced requests."
          note="At one request all three 8B shapes are within 2% (full report, section 4.4)."
        >
          <Duel a="MI300X" b="H200" max={1.6} groups={[{ rows: balancedRows }]} />
        </Figure>

        <Figure
          id="kv"
          title="If every request used the whole 16k-token window, the MI300X would fit 20 and the H200 11"
          lede={`Llama 3.3 70B in FP8. The KV cache holds ${num(gpuKv.mi300x.tokens)} tokens on the MI300X and ${num(gpuKv.h200.tokens)} on the H200.`}
          note="From the vLLM server logs, at identical settings: --max-model-len 16384 (the context window: how much text, prompt and reply together, one request can hold) and --gpu-memory-utilization 0.90. vLLM gives each request cache as its text grows, so the shorter requests measured below fit many more at once. An H200 could also fit more by capping each request's window; that was not measured."
        >
          <Seats
            caption="Requests of the full 16k-token window (16,384 tokens) the KV cache holds at once."
            rows={[
              { name: "MI300X", count: Number(gpuKv.mi300x.concurrency), shown: `${gpuKv.mi300x.concurrency}, from ${gpuKv.mi300x.gib} GiB of cache`, first: true },
              { name: "H200", count: Number(gpuKv.h200.concurrency), shown: `${gpuKv.h200.concurrency}, from ${gpuKv.h200.gib.toFixed(2)} GiB of cache` },
            ]}
          />
        </Figure>

        <Figure
          id="crossover"
          title="On the 70B, the MI300X takes over once the H200's KV cache runs short"
          lede={`Llama 3.3 70B in FP8. Balanced requests go to the MI300X between ${balanced70.before} and ${balanced70.at} at once, decode-heavy ones between ${decode70.before} and ${decode70.at}.`}
          note={`The switches line up with the cache: at ${balanced70.at} at once, balanced requests hold about ${num(cacheFor(balanced70.at, balanced70.k[0], balanced70.k[1]))} tokens of KV cache once their replies are written, and decode-heavy ones at ${decode70.at} about ${num(cacheFor(decode70.at, decode70.k[0], decode70.k[1]))}: more than the H200's ${num(gpuKv.h200.tokens)} and less than the MI300X's ${num(gpuKv.mi300x.tokens)}. Prefill-heavy requests need as much, yet the H200 still leads, probably because most of their time goes on reading 8k-token prompts, matrix maths the H200 does faster.`}
        >
          <Duel
            a="MI300X"
            b="H200"
            max={1.6}
            groups={shapes.map((s) => ({
              title: s.title,
              rows: s.rows.map(([, c, a, b, l]): DuelRow => {
                const side = l.startsWith("MI300X") ? "a" : "b";
                return { label: `Concurrency ${c}`, detail: `MI300X ${num(a)}, H200 ${num(b)} output tokens a second`, who: side, ratio: parseFloat(margin(l)), shown: margin(l) };
              }),
            }))}
          />
        </Figure>

        <Figure
          id="tail"
          title="With 256 requests at once, the MI300X starts its slowest replies far sooner"
          lede={`Llama 3.3 70B in FP8. These requests are not being served slowly: at the same load the MI300X's total output is only ${margin(at256("1k/8k")[4])} higher (${shapeName("1k/8k").toLowerCase()}).`}
          note={`The 256 requests' 1k-token prompts, about ${num(cacheFor(256, 1, 0))} tokens, fit in the MI300X's cache at once but not in the H200's, so on the H200 the last requests wait for others to finish: in the 1k in, 8k out run, 1% of them waited about ${Math.round(gpuTail[1].h200 / 60)} minutes or longer. The study reports only this 99th percentile, not the median wait or the time to a whole reply.`}
        >
          <PairBars
            a="MI300X"
            b="H200"
            shortA="MI300X"
            shortB="H200"
            rows={gpuTail.map((r) => ({
              label: `Slowest 1% of waits for the first token, ${r.label}`,
              detail: "Concurrency 256. Shorter is better.",
              lead: `MI300X ${r.ratio} sooner`,
              a: { value: r.mi300x, shown: `${r.mi300x.toFixed(1)} s` },
              b: { value: r.h200, shown: `${num(r.h200, 1)} s` },
            }))}
          />
        </Figure>

        <Figure
          id="training"
          title="Training and energy on the 8B go to the H200"
          lede="Training, run step by step (eager) and compiled with torch.compile; and the output tokens each GPU served for each joule of energy. More is better on every row."
          note={`Energy is from the one point the full report gives it for. Power over the busy window was ${gpuEnergy.watts.mi300x} W on the MI300X and ${gpuEnergy.watts.h200} W on the H200. Training speed is not time to a trained model: a stack can be fast per step and converge worse.`}
        >
          <PairBars
            a="MI300X"
            b="H200"
            shortA="MI300X"
            shortB="H200"
            rows={[
              ...training.map((r) => ({
                label: `Training, ${r.label.toLowerCase()}`,
                detail: "8B, BF16, tokens a second",
                lead: `H200 ${times(r.ratio)} faster`,
                a: { value: r.mi300x, shown: num(r.mi300x, 1) },
                b: { value: r.h200, shown: num(r.h200, 1) },
              })),
              {
                label: "Tokens per joule",
                detail: "Llama 3.1 8B, balanced, concurrency 256",
                lead: `H200 ${times(energyLead)} more`,
                a: { value: gpuEnergy.mi300x, shown: String(gpuEnergy.mi300x) },
                b: { value: gpuEnergy.h200, shown: String(gpuEnergy.h200) },
              },
            ]}
          />
        </Figure>

        <More id="numbers" title="Every number" summary="The winners, the data sheet, the KV cache and both load sweeps as tables">
          <Table label="Who won what" head={["Workload", "Winner", "Margin"]} rows={winners} />
          <Table
            label="Data sheet"
            head={["Data sheet", "MI300X", "H200", "Lead on paper"]}
            right={[1, 2]}
            rows={[
              ...sheet.map((s) => [s.label, s.paperShown[0], s.paperShown[1], `MI300X ${times(ratioOf(s.paper[0], s.paper[1]))}`]),
              ["Memory", `${gpuCapacityGb[0]} GB`, `${gpuCapacityGb[1]} GB`, `MI300X ${times(ratioOf(gpuCapacityGb[0], gpuCapacityGb[1]))}`],
            ]}
          />
          <Table
            label="Measured, best size or kernel"
            head={["Measured, best size or kernel", "MI300X", "H200", "Lead measured", "Share of listed peak, MI300X and H200"]}
            right={[1, 2]}
            min="44rem"
            rows={sheet.map((s) => [
              s.label,
              s.measuredShown[0],
              s.measuredShown[1],
              `${s.measured[0] > s.measured[1] ? "MI300X" : "H200"} ${times(ratioOf(s.measured[0], s.measured[1]))}`,
              `${pct(s.share[0])} and ${pct(s.share[1])}`,
            ])}
          />
          <Table
            label="KV cache capacity"
            head={["", "Available KV cache", "KV cache tokens", "Requests of 16k tokens"]}
            right={[1, 2, 3]}
            rows={[
              ["MI300X", `${gpuKv.mi300x.gib} GiB`, num(gpuKv.mi300x.tokens), gpuKv.mi300x.concurrency],
              ["H200", `${gpuKv.h200.gib.toFixed(2)} GiB`, num(gpuKv.h200.tokens), gpuKv.h200.concurrency],
            ]}
          />
          <Table
            label="Llama 3.1 8B balanced serving"
            head={["Concurrency", "MI300X, tok/s", "H200, tok/s", "H200 lead", "MI300X, ms per output token", "H200, ms per output token"]}
            right={[1, 2, 3, 4, 5]}
            rows={gpuBalanced.map(([c, a, b, r, ma, mb]) => [c, num(Number(a)), num(Number(b)), r, ma, mb])}
          />
          <Table
            label="Llama 3.3 70B FP8 serving"
            head={["Shape", "Concurrency", "MI300X, tok/s", "H200, tok/s", "Lead"]}
            right={[1, 2, 3]}
            rows={gpu70b.map(([s, c, a, b, l]) => [shapeName(s), c, num(a), num(b), l])}
          />
        </More>
      </Section>

      <Section id="method" title="How we ran it">
        <Rows>
          <Row label="Machines">
            One MI300X on a DigitalOcean GPU droplet: {gpuMachines.mi300x.gib} GiB of HBM3 memory, {gpuMachines.mi300x.watts} W limit. One H200 on Nebius:{" "}
            {gpuMachines.h200.gib} GiB of HBM3e, {gpuMachines.h200.watts} W limit, with MIG (NVIDIA&apos;s way of splitting one GPU into several) off. The MI300X was not
            partitioned either (SPX mode), so each ran as one whole GPU.
          </Row>
          <Row label="Software">
            vLLM 0.26.0 and PyTorch 2.11.0 on both, in the vLLM project&apos;s own container for each platform, not a vendor&apos;s fork. The intended difference is ROCm against CUDA, AMD&apos;s and NVIDIA&apos;s software
            under PyTorch. The weight files were the same on both, checked by hash.
          </Row>
          <Row label="Models">
            Llama 3.1 8B in BF16. Llama 3.3 70B in FP8, which each GPU derives from the same BF16 checkpoint in its own FP8 format. gpt-oss-120b as published, in 4-bit MXFP4.
          </Row>
          <Row label="Load">
            vLLM&apos;s own load tool, vllm bench serve, holding a set number of requests in flight, with four prompts for each request in flight (two for decode-heavy, except
            on the 8B) and replies of fixed length. The 8B ran at 1, 4, 8, 16, 32, 64, 128 and 256 requests; the 70B and gpt-oss-120b at up to five of those levels.
          </Row>
          <Row label="Microbenchmarks">
            Matrix maths through PyTorch&apos;s matmul, which calls AMD&apos;s hipBLASLt or NVIDIA&apos;s cuBLASLt, each size the median of 200 runs with the cache flushed
            between runs. Bandwidth from five BabelStream kernels on 8 GiB arrays; dot was the best on each GPU.
          </Row>
          <Row label="Training">
            A model built to Llama 3.1 8B&apos;s exact shape, 8.03 billion weights, in pure BF16: 4,096-token sequences, AdamW, gradient checkpointing and the same seed on
            both; both started from the same loss.
          </Row>
          <Row label="Sustained load">
            30 minutes of the 8B with 64 requests at once. Neither GPU throttles, that is, slows itself down to stay cool: the MI300X held 99.2% of its peak and the H200
            99.7%. The MI300X needed more warming up: its peak was 28.3% above its first run, against 15.8% on the H200.
          </Row>
          <Row label="Numbers">
            164 serving data points, 0 dropped for missing telemetry. Serving figures are medians or percentiles over a fixed grid, with power and use logged once a
            second; none are best-of-N. The measured data-sheet rows are the best size or kernel, each a median.
          </Row>
        </Rows>
      </Section>

      <Section id="limits" title="Limits">
        <Rows>
          <Row label="A virtual function">
            The MI300X was reached through virtualization (an SR-IOV virtual function), not bare metal. It presented the whole chip, 304 compute units, 192 GB and the full 750 W
            limit, and sustained 100% use at 750 W, so it behaves as a whole GPU. Virtualization overhead cannot be excluded, and the H200 is not virtualized the same way.
            Any overhead can only lower the MI300X&apos;s results, so its wins stand and its losses may be overstated. This is the largest caveat.
          </Row>
          <Row label="Warm-up">
            Results depend on the path a sweep takes to each load, more on the MI300X. Reaching the same load by another path moved its results by up to 42.3%, against
            14.4% on the H200; repeating one path moved them by 0.5% at most. Both GPUs took the same paths, but the full report finds a coarse path costs the MI300X more,
            and the 70B and gpt-oss-120b sweeps use one.
          </Row>
          <Row label="Different providers">Host CPUs, RAM, Linux kernels (Ubuntu 26.04 against 24.04) and storage differ.</Row>
          <Row label="One of each">Unit-to-unit variation is not characterised.</Row>
          <Row label="Compilers and drivers">
            Holding vLLM and PyTorch constant removes the framework variable but not the compiler, kernel-library and driver variable.
          </Row>
          <Row label="FP8 is not bit-identical">
            The GPUs implement different FP8 encodings. On 16 fixed prompts, 3 replies matched
            exactly between the GPUs on the 70B in FP8, against 10 on the 8B in BF16, and the two GPUs&apos; average confidence in each token (mean log-probability)
            differed 4.7× more on the 70B in FP8.
          </Row>
          <Row label="Not measured">Several GPUs. Nothing here speaks to scaling, collectives or interconnect.</Row>
        </Rows>
        <Note>
          Read the methodology before quoting these numbers. The full report has the microbenchmarks, the mixture-of-experts model, vendor tuning, training and the corrections made
          during the study.
        </Note>
      </Section>
    </Post>
  );
}
