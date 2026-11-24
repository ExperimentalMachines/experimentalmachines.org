import { Dots, Duel, PairBars } from "@/components/research/Compare";
import Post, { Figure, Findings, More, Note, postMetadata, Row, Rows, Section, Table } from "@/components/research/Post";
import {
  laptopAnemll,
  laptopCloseCall,
  laptopDuel,
  laptopLinks,
  laptopNpuBars,
  laptopNpuShape,
  laptopPenalty,
  laptopQuality,
  laptopRun,
  laptopSustained,
  laptopSustainedRates,
  laptopTraining,
} from "@/lib/hardware-studies";

const href = "/experiments/m5-x2-elite/";

export const metadata = postMetadata(href);

const n = (x: number) => x.toLocaleString("en-US", { maximumFractionDigits: x < 1000 ? 1 : 0 });
// Rounds half up on the decimal value, so 2.295 shows as 2.30 and not 2.29.
const fix = (x: number, d: number) => (Math.round(x * 10 ** d + 1e-9) / 10 ** d).toFixed(d);
const times = (x: number) => `${fix(x, 1)}×`;
// "2.1× to 3.1×", or one value when the ends round the same.
const spanTimes = (xs: number[]) => {
  const [lo, hi] = [Math.min(...xs), Math.max(...xs)].map(times);
  return lo === hi ? lo : `${lo} to ${hi}`;
};
const span = (xs: number[], d: number) => {
  const [lo, hi] = [Math.min(...xs), Math.max(...xs)].map((x) => fix(x, d));
  return lo === hi ? lo : `${lo} to ${hi}`;
};
const andList = (xs: (number | string)[]) => `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`;

// The llama.cpp results: each machine's rate, who leads and by how much.
type LlmRow = { model: string; test: string; m5: number; x2: number; threads?: { m5: number; x2: number } };
const lead = (r: LlmRow) => Math.max(r.m5, r.x2) / Math.min(r.m5, r.x2);
const gpu: LlmRow[] = laptopDuel.find((g) => g.engine === "GPU")!.rows;
const cpu: LlmRow[] = laptopDuel.find((g) => g.engine === "CPU")!.rows;
const phase = (rows: LlmRow[], p: "prefill" | "decode") => rows.filter((r) => r.test.startsWith(p)).map(lead);
const x2Threads = cpu.map((r) => r.threads!.x2);

// The X2 decodes faster on its own CPU than on its GPU, for both models.
const x2Decode = (["Gemma 3 1B", "Qwen3 8B"] as const).map((model) => ({
  model,
  cpu: cpu.find((r) => r.model === model && r.test === "decode")!.x2,
  gpu: gpu.find((r) => r.model === model && r.test === "decode")!.x2,
}));

// The NPU lane, in TFLOP/s.
const tflop = (gflops: number) => (gflops / 1000).toFixed(1);
const npu = Object.fromEntries(laptopNpuBars.map((r) => [r.label, r]));
const npuGflop = (2 * laptopNpuShape.batch * laptopNpuShape.size * laptopNpuShape.size * laptopNpuShape.layers) / 1e9;

// Training: the X2's CPU at every thread count it ran, against the M5's best.
const x2Train = Object.values(laptopTraining.x2.cpu);
const x2TrainThreads = Object.keys(laptopTraining.x2.cpu);
const m5TrainBest = Math.max(...Object.values(laptopTraining.m5.cpu));
const trainLead = Math.round(m5TrainBest / Math.max(...x2Train));
const { block } = laptopTraining;

// Q4_K_M's cost in speed, and Q4_0's matching speed-up: a loss of p% means Q4_0 runs 1 / (1 - p/100) as fast.
const penalties = laptopPenalty.flatMap((r) => [r.m5, r.x2]);
const worst = Math.max(...penalties);
const q40Speedup = 1 / (1 - worst / 100);

// Perplexity: what Q4_0 adds over Q4_K_M on each machine, and how far apart the two machines land.
const q40 = laptopQuality.find((q) => q.quant === "Q4_0")!;
const q4km = laptopQuality.find((q) => q.quant === "Q4_K_M")!;
const added = { m5: (q40.m5 / q4km.m5 - 1) * 100, x2: (q40.x2 / q4km.x2 - 1) * 100 };
const addedAbout = Math.round((added.m5 + added.x2) / 2);
const apart = (q: (typeof laptopQuality)[number]) => {
  const d = (Math.abs(q.x2 - q.m5) / q.m5) * 100;
  return `${d.toFixed(d < 0.01 ? 3 : 2)}%`;
};

// The closest llama.cpp call: the X2's lead in tok/s, set against each machine's run-to-run spread.
const closeGap = laptopCloseCall.x2.mean - laptopCloseCall.m5.mean;

// The 10-minute loop.
const sus = laptopSustainedRates;
const kept = Object.fromEntries(laptopSustained.map((r) => [r.label.startsWith("Prefill") ? "prefill" : "decode", r]));

export default function Laptops() {
  return (
    <Post
      href={href}
      sources={[
        { label: "The full report", href: laptopLinks.report },
        { label: "Methodology", href: laptopLinks.method },
        { label: "Code and raw results", href: laptopLinks.repo },
      ]}
    >
      <Section id="terms" title="What the tests measure">
        <Rows>
          <Row label="llama.cpp">
            An open-source program that runs language models on a CPU or a GPU. On the GPU it works through Metal,
            Apple&apos;s way into its GPU, on the M5, and through OpenCL, an open standard, on the X2&apos;s Adreno GPU.
          </Row>
          <Row label="Prefill and decode">
            {`Prefill reads the prompt, many tokens (small pieces of text) at once, so the chip's arithmetic sets its speed. Decode writes the reply one token at a time and reads the whole model from memory for each, so memory speed caps it. The two machines read memory at almost the same rate, which helps keep their decode gaps smaller than their prefill gaps.`}
          </Row>
          <Row label="Q4_0 and Q4_K_M">
            Quantized formats: ways of storing a model&apos;s numbers, its weights, in about 4 bits, smaller and faster at some cost in accuracy. Every llama.cpp speed here uses
            Q4_0, the one format fairly optimised on all four engines (both CPUs, Metal and OpenCL), except where it is compared with Q4_K_M, the format people more often
            ship.
          </Row>
          <Row label="NPU">
            A processor built for AI work: Apple&apos;s Neural Engine and Qualcomm&apos;s Hexagon. Each was given the same matrix maths, the core of a model, in 16-bit (fp16)
            and 8-bit (int8) numbers, measured in TFLOP/s: trillions of calculations a second.
          </Row>
          <Row label="PyTorch">The most used library for training models. Its speed here is the same TFLOP/s, on a small piece of a model learning from data.</Row>
          <Row label="Perplexity">How surprised a model is by real text; lower is better. It measures what a format costs in accuracy.</Row>
        </Rows>
      </Section>

      <Section id="findings" title="What we found">
        <Findings
          items={[
            {
              headline: "The M5 wins every llama.cpp GPU test",
              line: `The M5's GPU, through Metal, ran prefill ${spanTimes(phase(gpu, "prefill"))} as fast as the X2 Elite's GPU through OpenCL, and decode ${spanTimes(phase(gpu, "decode"))} as fast.`,
            },
            {
              headline: "The X2 Elite wins every llama.cpp CPU test",
              line: `Its Oryon cores, at their best of ${Math.min(...x2Threads)} to ${Math.max(...x2Threads)} threads, beat the M5's 10 cores: ${spanTimes(phase(cpu, "prefill"))} on prefill, but only ${spanTimes(phase(cpu, "decode"))} on decode.`,
            },
            {
              headline: "The NPUs nearly tie in 16-bit numbers",
              line: `In fp16, Hexagon did ${tflop(npu.fp16.x2)} TFLOP/s and the Neural Engine ${tflop(npu.fp16.m5)}. The int8 results are not like for like: each chip ran a different 8-bit scheme, so they do not rank the chips.`,
            },
            {
              headline: "Training on the X2 looks held back by software",
              line: `PyTorch trained one transformer block at ${span(x2Train, 2)} TFLOP/s on the X2's CPU at ${andList(x2TrainThreads).replace(" and ", " or ")} threads, against ${fix(m5TrainBest, 2)} on the M5's. A raw matrix multiply was as flat, which points to PyTorch's Windows on Arm build, not the chip.`,
            },
            {
              headline: "Q4_0's speed costs some accuracy",
              line: `Q4_0 ran up to ${times(q40Speedup)} as fast as Q4_K_M on the CPU, but its perplexity was about ${addedAbout}% higher than Q4_K_M's on both machines.`,
            },
            {
              headline: "With a desk fan on it, the Air lost some decode and stayed faster",
              line: `Over a 10-minute loop it kept ${kept.prefill.a}% of its peak prefill and ${kept.decode.a}% of its peak decode; the cooled X2 board kept ${kept.prefill.b}% and ${kept.decode.b}%. In tok/s the Air stayed ahead: ${n(Math.round(sus.m5.prefill))} against ${n(Math.round(sus.x2.prefill))} on prefill, ${sus.m5.decode} against ${sus.x2.decode} on decode.`,
            },
          ]}
        />
      </Section>

      <Section id="results" title="The results">
        <Figure
          id="llm"
          title="The GPU goes to the M5, the CPU to the X2 Elite"
          note={`Bar length is on a log scale that starts at 1× on the centre line, so 2× sits halfway to 4×. Each row's second line is tokens per second, with each machine's best thread count on the CPU. On the X2 the CPU decodes faster than its own GPU: ${x2Decode.map((d) => `${n(d.cpu)} against ${n(d.gpu)} tok/s on ${d.model}`).join(", ")}.`}
        >
          <Duel
            a="Apple M5"
            b="X2 Elite"
            max={4}
            ticks={[2, 4]}
            groups={laptopDuel.map((g) => ({
              title: `On the ${g.engine}`,
              rows: g.rows.map((r) => {
                const m5Leads = r.m5 > r.x2;
                const ratio = lead(r);
                return { label: `${r.model} ${r.test}`, who: m5Leads ? ("a" as const) : ("b" as const), ratio, shown: times(ratio), detail: `M5 ${n(r.m5)}, X2 ${n(r.x2)}` };
              }),
            }))}
          />
        </Figure>

        <Figure
          id="npu"
          title="Each NPU's matrix speed, in 16-bit and 8-bit numbers"
          note={`The M5 also runs a language model on its NPU: Anemll, an open-source project that compiles models for the Neural Engine, gives ${n(laptopAnemll.prefill)} tok/s prefill and ${n(laptopAnemll.decode)} tok/s decode on ${laptopAnemll.model}. For Hexagon we found no generative runtime that installs without a Qualcomm developer account or a build from source; Qualcomm's own Genie was not tried.`}
        >
          <PairBars
            a="Apple M5, Neural Engine"
            b="X2 Elite, Hexagon"
            shortA="M5"
            shortB="X2"
            shared
            // Shown in TFLOP/s, the unit the findings and the table use, so one reading never appears in two units.
            rows={laptopNpuBars.map((r) => ({
              label: r.label,
              detail: r.label === "int8" ? "TFLOP/s, a different scheme on each chip" : "TFLOP/s, the same test on both",
              a: { value: r.m5, shown: tflop(r.m5) },
              b: { value: r.x2, shown: tflop(r.x2) },
            }))}
          />
          <Note>
            In int8 the Neural Engine stored the weights in 8 bits, while Hexagon added steps that convert to and from 8 bits around the maths, which cost it more than they
            saved at this size. Both are counted as the same work, in TFLOP/s.
          </Note>
        </Figure>

        <Figure
          id="training"
          title={`The M5 trained about ${trainLead}× faster on its CPU, and the X2's GPU could not train`}
          lede={`One transformer block, the unit a language model repeats, learning from batches of ${block.batch} × ${block.seq} tokens in 32-bit numbers (fp32).`}
          note={`MPS is PyTorch's way into Apple's GPU. Nor could the X2's GPU train through ggml, the library under llama.cpp: its OpenCL backend lacks a needed function, memset_tensor, while the same program trains on the CPU.`}
        >
          <PairBars
            a="Apple M5"
            b="X2 Elite"
            shortA="M5"
            shortB="X2"
            shared
            rows={[
              {
                label: "CPU",
                detail: "TFLOP/s",
                a: { value: m5TrainBest, shown: fix(m5TrainBest, 2) },
                b: { value: Math.max(...x2Train), shown: `${span(x2Train, 2)}, at ${andList(x2TrainThreads).replace(" and ", " or ")} threads` },
              },
              { label: "GPU", detail: "TFLOP/s", a: { value: laptopTraining.m5.gpu, shown: `${fix(laptopTraining.m5.gpu, 2)}, MPS` }, b: null, missing: "no PyTorch backend for Adreno" },
            ]}
          />
        </Figure>

        <Figure
          id="quant"
          title={`Switching to Q4_K_M costs ${Math.min(...penalties)}% to ${worst}% of the speed`}
          lede={`Gemma 3 1B moved from Q4_0 to Q4_K_M. A longer bar is a bigger loss, and the two machines lose in different places.`}
        >
          <PairBars
            a="Apple M5"
            b="X2 Elite"
            shortA="M5"
            shortB="X2"
            shared
            rows={laptopPenalty.map((r) => ({
              label: r.label,
              a: { value: r.m5, shown: `−${r.m5}%` },
              b: { value: r.x2, shown: `−${r.x2}%` },
            }))}
          />
        </Figure>

        <Figure
          id="quality"
          title="Gemma 3 1B's perplexity in each format, on each GPU"
          lede="Gemma 3 1B scored with llama.cpp's perplexity tool on a byte-identical wikitext-2 corpus, 40 chunks, on each GPU."
          note="The ± is the tool's own error estimate. The report puts the Q4_0 gap down to small differences between the Metal and OpenCL code for that format, not an error."
        >
          <Table
            label="Perplexity"
            head={["Gemma 3 1B", "Apple M5", "Snapdragon X2 Elite", "Difference"]}
            right={[1, 2, 3]}
            min="30rem"
            rows={[
              ...laptopQuality.map((q) => [q.quant, `${q.m5.toFixed(4)} ± ${q.m5Err.toFixed(2)}`, `${q.x2.toFixed(4)} ± ${q.x2Err.toFixed(2)}`, apart(q)]),
              ["Added by Q4_0", `+${added.m5.toFixed(1)}%`, `+${added.x2.toFixed(1)}%`, ""],
            ]}
          />
        </Figure>

        <Figure
          id="sustained"
          title="Over ten minutes the Air kept its prefill speed and lost some decode"
          lede="The fanless Air had a desk fan pointed at it; the X2 board is actively cooled. The scale starts at 85%."
          note={`Qwen3 8B Q4_0 on the GPU: a 512-token prompt and a ${laptopRun.reply}-token reply per pass (${sus.m5.passes} passes on the M5, ${sus.x2.passes} on the X2). Retention is the steady rate as a share of the peak. The steady rates sit below the first chart's, which came from a cool machine.`}
        >
          <Dots a="Apple M5" b="X2 Elite" from={85} to={100} rows={laptopSustained} />
        </Figure>

        <More id="numbers" title="Every number" summary="The llama.cpp, NPU and training results as tables">
          <Table
            label="llama.cpp results"
            head={["Test", "Apple M5, tok/s", "Snapdragon X2 Elite, tok/s", "Winner"]}
            right={[1, 2]}
            min="34rem"
            rows={laptopDuel.flatMap((g) =>
              (g.rows as LlmRow[]).map((r) => [
                `${r.model}, ${g.engine} ${r.test}`,
                r.threads ? `${n(r.m5)} (${r.threads.m5} threads)` : n(r.m5),
                r.threads ? `${n(r.x2)} (${r.threads.x2} threads)` : n(r.x2),
                `${r.m5 > r.x2 ? "M5" : "X2"} ${times(lead(r))}`,
              ]),
            )}
          />
          <Table
            label="NPU matrix maths"
            head={["Precision", "Apple M5, Neural Engine", "Snapdragon X2 Elite, Hexagon"]}
            right={[1, 2]}
            rows={[
              ["fp16", `${tflop(npu.fp16.m5)} TFLOP/s`, `${tflop(npu.fp16.x2)} TFLOP/s`],
              ["int8", `${tflop(npu.int8.m5)} TFLOP/s (8-bit weights)`, `${tflop(npu.int8.x2)} TFLOP/s (converts to and from 8 bits)`],
            ]}
          />
          <Table
            label="Training"
            head={["PyTorch, fp32", "Apple M5", "Snapdragon X2 Elite"]}
            right={[1, 2]}
            rows={[
              [
                "CPU, transformer block",
                `${fix(m5TrainBest, 2)} TFLOP/s (10 threads)`,
                `${span(x2Train, 2)} TFLOP/s (${andList(x2TrainThreads).replace(" and ", " or ")} threads)`,
              ],
              ["CPU, 4,096 × 4,096 matrix multiply", `${fix(laptopTraining.m5.matmul, 1)} TFLOP/s`, `${span(Object.values(laptopTraining.x2.matmul), 2)} TFLOP/s`],
              ["GPU, transformer block", `${fix(laptopTraining.m5.gpu, 2)} TFLOP/s (MPS)`, "No PyTorch backend for Adreno"],
            ]}
          />
        </More>
      </Section>

      <Section id="method" title="How we ran it">
        <Rows>
          <Row label="Apple M5">
            MacBook Air (Mac17,3), 4 performance and 6 efficiency cores, 10-core GPU, 16-core Neural Engine, 24 GB at about {laptopRun.bandwidth.m5} GB/s, macOS 26.5.2. An external fan was pointed at
            it during runs.
          </Row>
          <Row label="Snapdragon X2 Elite">
            X2E88100 on a Qualcomm reference board reached over Qualcomm Device Cloud: 18-core Oryon Gen 3 at 4.03 GHz, Adreno X2-90 GPU, Hexagon HTP v81 NPU, 32 GB at about{" "}
            {laptopRun.bandwidth.x2} GB/s, Windows 11 ARM64.
          </Row>
          <Row label="LLM">
            {`llama.cpp b10152, the official prebuilt release on each OS. The M5 has one macOS build, with Metal: its GPU runs put every layer on the GPU, and its CPU runs put none there (-ngl 0), with Apple's Accelerate BLAS also loaded. The X2 used the OpenCL build for its Adreno GPU and the CPU build for its CPU. GGUF files SHA-256 verified identical and the same arguments: prompts of 512 and 2,048 tokens on the GPU and 512 on the CPU, replies of ${laptopRun.reply} tokens, ${laptopRun.runs} runs each after a discarded first run. Thread sweeps instead of one fixed count, so neither core layout is favoured: ${andList(laptopRun.threads.m5)} threads on the M5, ${andList(laptopRun.threads.x2)} on the X2.`}
          </Row>
          <Row label="NPU">
            {`One PyTorch model, ${laptopNpuShape.layers} chained ${laptopNpuShape.size.toLocaleString("en-US")} × ${laptopNpuShape.size.toLocaleString("en-US")} matrix multiplications (GEMMs) at batch ${laptopNpuShape.batch.toLocaleString("en-US")}, ${Math.round(npuGflop)} GFLOP a run, exported to Core ML for the Neural Engine and to ONNX Runtime's QNN provider for Hexagon, with identical weights, and checked against PyTorch's answer on every run.`}
          </Row>
          <Row label="Training">
            {`PyTorch 2.8.0 and an identical script: one transformer block ${block.width.toLocaleString("en-US")} wide with ${block.heads} attention heads, forward and backward passes with the AdamW optimizer, in fp32, at ${andList(Object.keys(laptopTraining.m5.cpu))} threads on the M5 and ${andList(x2TrainThreads)} on the X2.`}
          </Row>
          <Row label="Sustained">
            The same 10-minute loop on both. It ran after the rest of the tests, one run per pass, so both machines started warm.
          </Row>
        </Rows>
      </Section>

      <Section id="limits" title="Limits">
        <Rows>
          <Row label="18 cores against 10">This compares two products, not two core designs.</Row>
          <Row label="Cooling">The sustained figures do not show how the Air slows with no fan.</Row>
          <Row label="The M5's CPU runs">
            The M5&apos;s CPU numbers come from its Metal build, not from a CPU-only build. The logs do not record whether Metal or BLAS took part of the work, so read them as what that build does with the GPU switched off, not as a pure-CPU measurement.
          </Row>
          <Row label="Close calls">
            {`Each llama.cpp number is the mean of ${laptopRun.runs} runs. The closest call is Gemma 3 1B CPU decode: the X2 leads by ${fix(closeGap, 1)} tok/s (${times(laptopCloseCall.x2.mean / laptopCloseCall.m5.mean)}), ${fix(closeGap / laptopCloseCall.m5.sd, 1)} times the M5's run-to-run spread (standard deviation) of ${fix(laptopCloseCall.m5.sd, 1)} tok/s; the X2's spread was ${fix(laptopCloseCall.x2.sd, 2)}. The lead is small but larger than that noise.`}
          </Row>
          <Row label="No efficiency claims">There is no equal-quality power measurement on Windows.</Row>
          <Row label="The NPU lane">It is a controlled test of matrix maths, not a comparison of a language model running on each NPU.</Row>
          <Row label="One board">No retail X2 laptop was tested. With less cooling than this board, one may slow more under sustained load.</Row>
        </Rows>
        <Note>Read the methodology before quoting these numbers.</Note>
      </Section>
    </Post>
  );
}
