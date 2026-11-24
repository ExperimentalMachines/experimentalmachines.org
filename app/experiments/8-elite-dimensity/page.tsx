import { PairBars, Picks } from "@/components/research/Compare";
import Post, { Figure, Findings, More, postMetadata, Row, Rows, Section, Table } from "@/components/research/Post";
import {
  phoneBars,
  phoneGpuCpu,
  phoneLinks,
  phoneNpuLatency,
  phoneSameApi,
  phoneTable,
  phoneTrainLoss,
  phoneUltimate,
  type PhoneBar,
} from "@/lib/hardware-studies";

const href = "/experiments/8-elite-dimensity/";

export const metadata = postMetadata(href);

// Multiples use the middle of each range, as figure 1's note says; under 3× they keep one decimal.
const mid = ([lo, hi]: [number, number]) => (lo + hi) / 2;
const times = (r: PhoneBar) => mid(r.elite) / mid(r.dimensity);
const about = (x: number) => (x < 3 ? x.toFixed(1) : String(Math.round(x)));
const show = ([lo, hi]: [number, number], approx?: boolean) =>
  `${approx ? "about " : ""}${lo === hi ? lo.toLocaleString("en-US") : `${lo.toLocaleString("en-US")} to ${hi.toLocaleString("en-US")}`}`;
const bar = (key: PhoneBar["key"]) => {
  const r = phoneBars.find((b) => b.key === key);
  if (!r) throw new Error(`No phone bar ${key}`);
  return r;
};
const ownCpu = (r: { gpu: number; cpu: number }) => `${(r.gpu / r.cpu).toFixed(1)}×`;
const option = (r: PhoneBar, side: "elite" | "dimensity", pick?: boolean) => ({
  value: r[side][1],
  low: r[side][0],
  shown: show(r[side], side === "dimensity" && r.aboutDimensity),
  pick,
});

const cpuSpan = [times(bar("cpuDecode")), times(bar("cpuPrefill"))].sort((x, y) => x - y).map((x) => x.toFixed(1));
const sameApi = phoneSameApi.matmul;
const npu = phoneNpuLatency.dimensity;
const loss = phoneTrainLoss.dimensity;
const ultimate = phoneUltimate;

export default function Phones() {
  return (
    <Post
      href={href}
      sources={[
        { label: "Code and raw results", href: phoneLinks.repo },
        { label: "Snapdragon 8 Elite report", href: phoneLinks.qualcomm },
        { label: "Dimensity 9500s report", href: phoneLinks.mediatek },
        { label: "Dimensity rerun in Ultimate mode", href: phoneLinks.ultimate },
      ]}
    >
      <Section id="terms" title="The phones, and the words used here">
        <Rows>
          <Row label="The phones">
            The Snapdragon 8 Elite sat in Qualcomm&apos;s reference phone (QRD), a test phone in Qualcomm&apos;s cloud. The Dimensity 9500s sat in a retail POCO X8 Pro Max, a
            Xiaomi phone. Each chip has a CPU, a GPU and an NPU.
          </Row>
          <Row label="adb and Termux">
            adb is a debugging connection that runs programs on a phone from a computer. Termux is an ordinary app with a terminal, so programs in it get only an app&apos;s
            access.
          </Row>
          <Row label="OpenCL and Vulkan">The two ways a program drives a phone&apos;s GPU for maths. Each phone&apos;s software decides which of them apps may use.</Row>
          <Row label="Inference and training">
            Inference runs a trained model. Training adjusts its numbers, the weights, to cut its error on examples: a forward pass makes a guess, and a backward pass works out
            each change.
          </Row>
          <Row label="Prefill and decode">Prefill reads the prompt, many tokens (small pieces of text) at once. Decode writes the reply, one token at a time.</Row>
          <Row label="llama.cpp and ggml">
            llama.cpp runs language models on a CPU or a GPU; ggml is the maths library under it, also used for the matrix and training tests. The model is Gemma 3 1B, a small
            Google model with about a billion weights, quantized: stored in about 4 bits (Q4_K_M), smaller and faster at some cost in accuracy.
          </Row>
          <Row label="Matrix maths">
            Multiplying grids of numbers, the core of a model; some GPUs have matrix units built for it. A 1024³ test multiplies two 1024-by-1024 grids. Speeds are in GOPS or
            GFLOP/s, billions of calculations a second.
          </Row>
        </Rows>
      </Section>

      <Section id="findings" title="What we found">
        <Findings
          items={[
            {
              headline: "The Snapdragon leads every measured workload",
              line: `On the QRD against the POCO: about ${about(times(bar("npu")))}× on a small NPU test, ${cpuSpan[0]} to ${cpuSpan[1]}× running a language model on the CPU, and about ${about(times(bar("matmul")))}× on GPU matrix maths, with OpenCL against Vulkan.`,
            },
            {
              headline: "The best split differs on each chip",
              line: "Prefill ran fastest on the Snapdragon's GPU but on the Dimensity's CPU. Decode ran fastest on the Snapdragon's CPU; on the Dimensity, GPU and CPU are too close to call.",
            },
            {
              headline: "Both NPUs run models, and neither one's public software can train them",
              line: "Each chip's public NPU software has no steps that update weights, and locks them in when a model is prepared for the NPU.",
            },
            {
              headline: "They are open in opposite places",
              line: "The Dimensity's OpenCL is closed to apps, so only Vulkan worked. The Snapdragon's OpenCL is listed open to apps and worked over adb, while its Vulkan failed on quantized models.",
            },
            {
              headline: "GPU training runs fully on the Snapdragon, partly on the Dimensity",
              line: `A tiny model trained through Vulkan. The Snapdragon's GPU ran every step and matched its CPU's final error exactly. The Dimensity's needed its matrix units off, left the backward pass to the CPU, and ended at an error of ${loss.gpu.toFixed(2)}, against ${loss.cpu.toFixed(2)} on its CPU.`,
            },
          ]}
        />
      </Section>

      <Section id="results" title="The results">
        <Figure
          id="lead"
          title="Every workload, measured on both phones"
          lede="The QRD against the POCO, with the same workloads on both. Each GPU ran through the route that works for all of these tests: OpenCL on the Snapdragon, Vulkan on the Dimensity. Each row has its own scale; tok/s is tokens a second. A bar is solid to the low end of a range and faint to the high end."
          note={`Ranges are two runs on the Snapdragon, and warm and cold runs on the POCO; multiples use the middle. The NPU test is small, so its numbers are a floor, not either NPU's peak, and in the Dimensity's logged session its average latency was about ${Math.round(npu.avg / npu.best)}× its best (${npu.avg} against ${npu.best} ms). With Vulkan on both GPUs, the Snapdragon's matrix maths at 1024³ was about ${Math.round(sameApi.eliteVulkan / sameApi.dimensityVulkan)}× the Dimensity's (${sameApi.eliteVulkan} against ${sameApi.dimensityVulkan} GFLOP/s); through OpenCL it was about ${Math.round(sameApi.eliteOpenCL / sameApi.dimensityVulkan)}×.`}
        >
          <PairBars
            a="Snapdragon 8 Elite"
            b="Dimensity 9500s"
            shortA="8 Elite"
            shortB="D9500s"
            rows={phoneBars.map((r) => {
              const own = r.ownCpu ? phoneGpuCpu[r.ownCpu] : undefined;
              return {
                label: r.label,
                detail: own ? `${r.unit}. Each GPU against its own CPU: ${ownCpu(own.elite)} and ${ownCpu(own.dimensity)}` : r.unit,
                lead: `About ${about(times(r))}×`,
                a: { value: r.elite[1], low: r.elite[0], shown: show(r.elite) },
                b: { value: r.dimensity[1], low: r.dimensity[0], shown: show(r.dimensity, r.aboutDimensity) },
              };
            })}
          />
        </Figure>

        <Figure
          id="recipe"
          title="Gemma 3 1B on each processor of each phone"
          lede="Gemma 3 1B in tokens per second. Neither NPU appears: the study found no ready NPU build of the model for either chip. On the Dimensity, neither decode bar is marked the pick."
        >
          {/* No pick on the Dimensity's decode: the GPU's single reading falls inside the CPU's two-run range. The README picks
              GPU Vulkan decode there, but its about 27 tok/s sits inside the CPU's 22 to 31. */}
          <Picks
            machines={[
              {
                name: "Snapdragon 8 Elite",
                first: true,
                jobs: [
                  {
                    job: "Prefill",
                    options: [
                      { name: "GPU, OpenCL", ...option(bar("gpuPrefill"), "elite", true) },
                      { name: "CPU", ...option(bar("cpuPrefill"), "elite") },
                    ],
                  },
                  {
                    job: "Decode",
                    options: [
                      { name: "GPU, OpenCL", ...option(bar("gpuDecode"), "elite") },
                      { name: "CPU", ...option(bar("cpuDecode"), "elite", true) },
                    ],
                  },
                ],
              },
              {
                name: "Dimensity 9500s",
                jobs: [
                  {
                    job: "Prefill",
                    options: [
                      { name: "GPU, Vulkan", ...option(bar("gpuPrefill"), "dimensity") },
                      { name: "CPU", ...option(bar("cpuPrefill"), "dimensity", true) },
                    ],
                  },
                  {
                    job: "Decode",
                    options: [
                      { name: "GPU, Vulkan", ...option(bar("gpuDecode"), "dimensity") },
                      { name: "CPU", ...option(bar("cpuDecode"), "dimensity") },
                    ],
                  },
                ],
              },
            ]}
          />
        </Figure>

        <Figure
          id="access"
          title="What ordinary code could use on each chip"
          lede="The POCO ran everything as an app, in Termux. The QRD ran everything over adb, as root, so its OpenCL and NPU count as open to apps because the phone lists the libraries they need as public, not because an app was tested."
        >
          <Table
            label="What ordinary code could use"
            head={["Route", "Snapdragon 8 Elite", "Dimensity 9500s"]}
            min="20rem"
            rows={[
              ["CPU", "Works", "Works"],
              // The QRD ran from adb in the unrestricted linker namespace; its OpenCL is in public.libraries.txt, so open to
              // apps by that list (snapdragon-8-elite/REPORT.md). The POCO's OpenCL failed from Termux, an app
              // (dimensity-9500s/REPORT.md).
              ["GPU through OpenCL", "Works, from adb", "Blocked for apps"],
              ["GPU through Vulkan", "Fails on quantized models", "Works"],
              ["NPU, inference", "Works, from adb", "Works"],
              // The reports found no backward or optimizer operations in QNN or NeuroPilot, and weights fixed when a graph
              // is compiled. That is the public software; nothing tested the silicon itself, so the row says no more than that.
              ["NPU, training", "No", "No"],
              ["GPU, training a small model", "Works, same error as the CPU", "Works with matrix units off and the backward pass on the CPU; higher error"],
            ]}
          />
        </Figure>

        <More id="comparison" title="Every test, side by side" summary="The full comparison, including APIs and training">
          <div className="hidden sm:block">
            <Table label="The comparison" head={["Test", "Snapdragon 8 Elite", "Dimensity 9500s"]} min="44rem" rows={phoneTable} />
          </div>
          {/* On a phone, one card per test with both chips stacked, so neither chip's column is off-screen. */}
          <dl className="divide-y divide-rule text-sm leading-6 sm:hidden">
            {phoneTable.map(([test, elite, dimensity]) => (
              <div key={test} className="py-3 first:pt-0 last:pb-0">
                <dt className="font-medium">{test}</dt>
                <dd className="mt-1 text-ink-soft">
                  <span className="font-medium text-ink">8 Elite:</span> {elite}
                </dd>
                <dd className="text-ink-soft">
                  <span className="font-medium text-ink">D9500s:</span> {dimensity}
                </dd>
              </div>
            ))}
          </dl>
        </More>
      </Section>

      <Section id="method" title="How we ran it">
        <Rows>
          <Row label="Phones">Dimensity 9500s (mt6991) in the POCO. Snapdragon 8 Elite (SM8750) in the QRD, on Qualcomm Device Cloud.</Row>
          <Row label="NPU workload">
            8 chained int8 fully connected layers, M=32 and K=N=2048, plus a single fp16 layer, timed over 30 runs; the page reports the best. The Snapdragon used QNN 2.42
            through ONNX Runtime 1.27.0 in burst mode; the Dimensity used NeuroPilot 8.2.26 directly.
          </Row>
          <Row label="LLM workload">llama.cpp&apos;s llama-bench, Gemma 3 1B Q4_K_M, a 128-token prompt and 64 generated tokens, two runs, the CPU at 8 threads.</Row>
          <Row label="GPU workload">
            ggml f32 mul_mat at 1024, 2048 and 4096 cubed; the charts use 4096. The Snapdragon ran OpenCL at ggml&apos;s default precision setting; the Dimensity ran Vulkan with
            its matrix units (coopmat) and f32 accumulation, its fastest setting at 4096.
          </Row>
          <Row label="Training step">
            One transformer layer&apos;s forward and backward matrix multiplications, 72·D²·T calculations for a layer of width D over T tokens, at D=1024 and T=2048 on both
            chips, with the precision settings above.
          </Row>
          <Row label="CPU baselines">Each GPU against its own CPU uses ggml&apos;s CPU backend with no thread count set, which runs 4 threads.</Row>
          <Row label="Small-model training">The same 385-parameter MLP, AdamW, MSE, 60 epochs, on each GPU through Vulkan and on its CPU.</Row>
        </Rows>
      </Section>

      <Section id="limits" title="Limits">
        <Rows>
          <Row label="Access paths">The QRD ran over adb from a folder free of the rules on which system libraries an app may load.</Row>
          <Row label="NPU drivers">
            MediaTek&apos;s NPU library was called directly. Qualcomm&apos;s QNN runtime is public, but calling it directly needs headers from a gated SDK, so it ran through ONNX
            Runtime with CPU fallback off. Both measure a quantized model running wholly on the NPU.
          </Row>
          <Row label="llama.cpp builds">
            MediaTek numbers were taken on 2026-07-13 on the then-current llama.cpp, with no commit recorded; Snapdragon numbers on commit 8e8681e on 2026-07-27. Treat small
            differences between the chips accordingly. The older build had no Vulkan kernel for OUT_PROD, which ggml uses for every matrix gradient, so the Dimensity&apos;s GPU training ran its
            backward pass on the CPU.
          </Row>
          <Row label="Thermals">
            A rerun of the POCO on 27 July in Ultimate mode, the top performance setting of HyperOS (Xiaomi&apos;s Android),
            while charging lifted its CPU prefill only from {ultimate.prefill.before} to {ultimate.prefill.after} tokens a second. Late in that {ultimate.minutes}-minute
            back-to-back run its GPU matrix maths had fallen from {ultimate.matmul.before} to {ultimate.matmul.after} GFLOP/s, with heat, charging and the screen being on all
            playing a part. The QRD, a larger reference phone with no fan, idled cool between tests and repeated within about {ultimate.qrdSpread[0]} to{" "}
            {ultimate.qrdSpread[1]}% across a back-to-back suite like the POCO&apos;s.
          </Row>
          <Row label="Scope">Longer prompts, other models and power use were not measured.</Row>
        </Rows>
      </Section>
    </Post>
  );
}
