import DecisionsFigure from "@/components/gguf/DecisionsFigure";
import {
  decoding,
  engineSplit,
  flipSplit,
  gateCounts,
  gateRule,
  inWords,
  q6Margin,
  recallAllowedDrop,
  releaseBar,
  rerunRecallDrop,
  rerunRecallNeeded,
  rerunShortBy,
} from "@/components/gguf/opengrad";
import ServingFigure from "@/components/gguf/ServingFigure";
import ThroughputFigure from "@/components/gguf/ThroughputFigure";
import Go from "@/components/home/Go";
import { link } from "@/components/home/ui";
import { Scroll, SwipeHint, th, thNum } from "@/components/openweights/pd-parts";
import Post, { Figure, Findings, More, P, postMetadata, Row, Rows, Section } from "@/components/research/Post";
import { sibling } from "@/lib/content";
import { ggufConditions, ggufLinks, ggufRecommended, ggufRows, type GgufRow } from "@/lib/gguf";
import { ggufBf16Conditions, ggufBf16Decisions, ggufBf16Links, ggufBf16Mixed, ggufBf16QuantFlips, ggufBf16Sweep } from "@/lib/gguf-bf16";

const href = "/experiments/a100-quantization/";

export const metadata = postMetadata(
  href,
  "Qwen3.5-2B, a tool-calling model, as BF16 GGUF and nine llama.cpp quantizations: which files pass OpenGrad's tool-use gate, how many decisions each changes, size and throughput on one NVIDIA A100, and the same weights on vLLM and an H200.",
);

const bf16 = ggufRows.find((r) => r.format === "BF16")!;
const q6 = ggufRows.find((r) => r.format === ggufRecommended)!;
const quant = ggufRows.filter((r) => r.format !== "BF16");
const bySize = [...quant].sort((a, b) => a.bytes - b.bytes);
const pct = (x: number) => `${Math.round(x * 100)}%`;
const genGain = quant.map((r) => r.tg / bf16.tg - 1);
const ppShare = quant.map((r) => r.pp / bf16.pp);
const flipsOf = (rung: string) => ggufBf16QuantFlips.find((r) => r.rung === rung)!.flips;
const q6Flips = flipsOf(ggufRecommended);
const q8Flips = flipsOf("Q8_0");
const examples = ggufBf16Decisions.examples.toLocaleString("en-US");
// Writing a token reads every weight once, so file size times generation speed is the memory traffic it needed.
const gbPerSecond = (r: GgufRow) => Math.round((r.bytes * r.tg) / 1e9);
const peakRow = ggufBf16Sweep.reduce((a, b) => (b.requestsPerSecond > a.requestsPerSecond ? b : a));
const topRow = ggufBf16Sweep.reduce((a, b) => (b.concurrency > a.concurrency ? b : a));
// Each load level sent one request per concurrent slot (perf_run.json records requests equal to
// concurrency), so prompt tokens over concurrency is the prompt each request carried. The mixed shape's
// prompts grow with load, and that, not the engine, is where most of the later rise in total tokens comes from.
const promptPerRequest = (r: typeof peakRow) => Math.round(r.promptTokens / r.concurrency);
const grouped = (x: number) => Math.round(x).toLocaleString("en-US");
const firstMixed = ggufBf16Mixed[0];
const lastMixed = ggufBf16Mixed[ggufBf16Mixed.length - 1];
const loneShort = ggufBf16Sweep.find((r) => r.concurrency === 1 && r.shape === "short")!;
const loneMixed = ggufBf16Sweep.find((r) => r.concurrency === 1 && r.shape === "mixed")!;
const q6Split = flipSplit[ggufRecommended];
const sharePct = (x: number) => `${Math.round(x * 100)}%`;

const Cell = "py-2.5 pr-4 text-right";
// The last column of the per-format table needs no gap after it, which is what lets the table fit a phone.
const LastCell = "py-2.5 text-right";
const lastTh = thNum.replace("pr-4 ", "");

export default function Gguf() {
  return (
    <Post
      href={href}
      sources={[
        { label: "Committed results", href: ggufLinks.results },
        { label: "Quantization report", href: ggufLinks.report },
        { label: "OpenGrad's errata", href: ggufLinks.errata },
        { label: "OpenGrad study page", href: ggufLinks.study },
        { label: "The ten files on Hugging Face", href: ggufLinks.files },
        { label: "H200 run report", href: ggufBf16Links.report },
        { label: "Agreement record", href: ggufBf16Links.agreement },
      ]}
    >
      <Section id="tested" title="What was tested">
        <div className="space-y-4">
          <P>
            The model is Qwen3.5-2B from OpenGrad,{" "}
            <Go href={sibling.url} className={link}>
              {sibling.name}
            </Go>
            &apos;s research repository, trained for tool use: calling functions to answer requests. GGUF is the file the llama.cpp engine runs; its quantized formats
            store the model&apos;s numbers in fewer bits, the digit in a name like {ggufRecommended} giving the main bit width. Speed was measured on an NVIDIA A100
            datacenter GPU.
          </P>
          <P>
            Each of {examples} test prompts has one right move, the decision: {gateCounts.callPrompts} need a tool call, {gateCounts.nonCallPrompts} a question back or a
            refusal. OpenGrad&apos;s gate, fixed before any file existed, scores recall (the share of needed calls made) and other measures against OpenGrad&apos;s original
            unquantized (BF16) run on the vLLM engine.
          </P>
        </div>
      </Section>

      <Section id="findings" title="What we found">
        <Findings
          items={[
            {
              headline: `${ggufRecommended} is the smallest file to pass OpenGrad's gate, by ${inWords(q6Margin)} example`,
              line: (
                <>
                  {ggufRecommended}&apos;s precision, the share of its calls that were right, is {gateCounts.q6CorrectCalls} of its {gateCounts.q6PredictedCalls}{" "}
                  calls against {gateCounts.q6CorrectNeeded} needed.
                </>
              ),
            },
            {
              headline: `Changing engine and GPU moved about as many decisions as ${ggufRecommended}`,
              line: `Moving the unquantized model from llama.cpp on the ${ggufBf16Conditions.llamacpp.gpuShort} to vLLM on a newer ${ggufBf16Conditions.vllm.gpuShort} GPU changed ${ggufBf16Decisions.flips} of ${examples} decisions. ${ggufRecommended} changed ${q6Flips}, Q8_0 ${q8Flips}: too close to tell apart.`,
            },
            {
              headline: "On this GPU, quantization mainly saves memory",
              line: `${ggufRecommended}'s file is ${q6.gib.toFixed(2)} GiB against BF16's ${bf16.gib.toFixed(2)} GiB, yet the quantized files write the reply (decode) only ${pct(Math.min(...genGain))} to ${pct(Math.max(...genGain))} faster, and read a long prompt (prefill) at ${pct(Math.min(...ppShare))} to ${pct(Math.max(...ppShare))} of BF16's speed.`,
            },
          ]}
        />
      </Section>

      <Section id="results" title="The results">
        <Figure
          id="formats"
          title={`Every format smaller than ${ggufRecommended} fails the gate`}
          lede={`The gate's verdict for each file, its size, and how many of its ${examples} decisions matched the unquantized BF16 file on llama.cpp.`}
          note={
            <>
              Decisions kept is counted against the BF16 GGUF, not the gate&apos;s original vLLM run, because that run kept only its totals, not each prompt&apos;s answer.
              Bits per weight is the file size over {(ggufConditions.params / 1e9).toFixed(2)}B parameters, metadata included: llama.cpp keeps some tensors at more bits
              than the name gives, so a Q2_K file averages{" "}
              {bySize[0].bitsPerWeight.toFixed(2)}.
            </>
          }
        >
          <Scroll label="Per-format table">
            <table className="w-full border-collapse text-sm tabular-nums">
              <thead>
                <tr className="align-bottom">
                  <th className={th}>Format</th>
                  <th className={th}>Quality gate</th>
                  <th className={thNum}>File</th>
                  <th className={thNum}>Bits per weight</th>
                  <th className={lastTh}>Decisions kept</th>
                </tr>
              </thead>
              <tbody>
                {[...bySize, bf16].map((r) => (
                  <tr key={r.format} className={`border-t border-rule align-top ${r.format === ggufRecommended ? "bg-bench font-medium" : ""}`}>
                    <td className="py-2.5 pr-4">
                      {r.format}
                      {r.format === ggufRecommended && <span className="block text-xs text-blue-deep sm:ml-2 sm:inline">smallest to pass</span>}
                    </td>
                    <td className={`py-2.5 pr-4 ${r.passes ? "" : "text-ink-soft"}`}>
                      {r.passes ? (r.format === ggufRecommended ? `passes by ${inWords(q6Margin)} example` : "passes") : "fails"}
                    </td>
                    <td className={`${Cell} whitespace-nowrap`}>{r.gib.toFixed(2)} GiB</td>
                    <td className={Cell}>{r.bitsPerWeight.toFixed(2)}</td>
                    <td className={LastCell}>{r.agreement === null ? "reference" : `${(r.agreement * 100).toFixed(1)}%`}</td>
                  </tr>
                ))}
                <tr className="border-t-2 border-rule align-top">
                  <td className="py-2.5 pr-4">
                    BF16 rerun
                    <span className="block text-xs text-ink-soft">
                      vLLM, {ggufBf16Conditions.vllm.gpuShort}
                    </span>
                  </td>
                  <td className="py-2.5 pr-4 text-ink-soft">fails by {inWords(rerunShortBy)} examples</td>
                  <td className={Cell} />
                  <td className={Cell} />
                  <td className={LastCell}>{(ggufBf16Decisions.agreement * 100).toFixed(1)}%</td>
                </tr>
              </tbody>
            </table>
          </Scroll>
        </Figure>

        <Figure
          id="decisions"
          title={`Moving to vLLM on an ${ggufBf16Conditions.vllm.gpuShort} changed ${ggufBf16Decisions.flips} decisions`}
          lede={`Decisions changed out of ${examples}, against the BF16 GGUF on llama.cpp, smallest file first. The "vLLM, ${ggufBf16Conditions.vllm.gpuShort}" bar is the same unquantized model, placed by its count.`}
          note={`Whiskers are exact 95% intervals on each count: where they overlap, the counts are not clearly different. Of ${ggufRecommended}'s ${q6Flips} changes, ${q6Split.broke} turned a right decision wrong and ${q6Split.fixed} a wrong one right; the move to vLLM turned ${engineSplit.broke} right decisions wrong and ${engineSplit.fixed} wrong ones right.`}
        >
          <DecisionsFigure />
        </Figure>

        <Figure id="rerun" title={`A rerun of the unquantized model on vLLM misses the gate by ${inWords(rerunShortBy)} examples`}>
          <div className="space-y-4">
            <P>
              Changing the engine, the GPU and the low-level maths code (kernels) together left {pct(ggufBf16Decisions.exactOutputAgreement)} of replies word for word
              the same. {ggufBf16Decisions.flipsTokenizerDivergent} of the {ggufBf16Decisions.flips} changed decisions fall on six prompts the two engines split into tokens differently; the other {ggufBf16Decisions.flipsEngineNumerics} could come from the
              engine, the GPU or the kernels.
            </P>
            <P>
              Scored with OpenGrad&apos;s gate, the same rerun made {gateCounts.rerunRecalled} of the {gateCounts.callPrompts} needed tool calls, against{" "}
              {gateCounts.referenceRecalled} in OpenGrad&apos;s original run. Its recall fell {rerunRecallDrop.toFixed(3)}, more than the {recallAllowedDrop.toFixed(4)} (1%)
              the gate allows: it needed {rerunRecallNeeded}. {ggufRecommended} passes by {inWords(q6Margin)} example and this rerun fails by {inWords(rerunShortBy)}, so, as{" "}
              <Go href={ggufLinks.errata} className={link}>
                OpenGrad&apos;s errata
              </Go>{" "}
              conclude, a pass or a fail this thin is within rerun noise.
            </P>
          </div>
        </Figure>

        <Figure
          id="throughput"
          title="Every quantized format generated faster than BF16 and read prompts slower"
          lede="Speed in tokens a second (tok/s), a token being a small piece of text, the unit a model reads and writes."
          note={`Why so little gain: writing a token reads every weight once, and BF16 moved ${gbPerSecond(bf16)} GB/s doing it, so the GPU can move at least that. ${ggufRecommended} moved only ${gbPerSecond(q6)} GB/s, so memory speed is not what holds the smaller files back. Speed does not follow size either: ${ggufRecommended} generates slower than the larger Q8_0, so the limit is likely each format's own work per token, which we did not profile. Prompts likely read slower because llama.cpp's quantized matrix code is slower than the GPU's BF16 matrix units; we did not profile it. Mean of ${ggufConditions.repetitions} llama-bench repetitions; whiskers are one standard deviation. The dashed line is BF16. Prompt throughput is shown at 2,048 tokens because the 512-token runs had a standard deviation of up to ${Math.round(ggufConditions.pp512MaxRelSd * 100)}% of their mean.`}
        >
          <ThroughputFigure />
        </Figure>

        <Figure
          id="serving"
          title={`On an ${ggufBf16Conditions.vllm.gpuShort}, vLLM's output rose to ${grouped(lastMixed.outputTps)} tokens a second at ${lastMixed.concurrency} requests at once`}
          lede={`The same BF16 weights also ran on vLLM, on an NVIDIA ${ggufBf16Conditions.vllm.gpuShort}: a separate serving test, not a speed comparison with the ${ggufBf16Conditions.llamacpp.gpuShort}.`}
          note={`Output tokens a second on the mixed shape, a mix of request lengths. Each load sent one wave of requests, as many as it ran at once, so the 1-request bar is a single ${firstMixed.outputTokens}-token reply, and two lone requests of the same size ran at ${loneShort.outputTps.toFixed(0)} and ${loneMixed.outputTps.toFixed(0)} tokens a second. The mix's prompts also grow with load, from ${promptPerRequest(firstMixed)} tokens a request at 1 to ${promptPerRequest(lastMixed)} at ${lastMixed.concurrency}, so load and request size change together.`}
        >
          <ServingFigure />
        </Figure>

        <More title="The vLLM serving sweep" summary="Requests and tokens a second at each load">
          <SwipeHint />
          <Scroll label="vLLM serving sweep">
            <table className="w-full min-w-[40rem] border-collapse text-sm tabular-nums">
              <thead>
                <tr className="align-bottom">
                  <th className={thNum}>Concurrent</th>
                  <th className={th}>Shape</th>
                  <th className={thNum}>Prompt per request</th>
                  <th className={thNum}>Requests/s</th>
                  <th className={thNum}>Output tok/s</th>
                  <th className={thNum}>Total tok/s</th>
                </tr>
              </thead>
              <tbody>
                {ggufBf16Sweep.map((r) => (
                  <tr key={`${r.concurrency}-${r.shape}`} className="border-t border-rule">
                    <td className={Cell}>{r.concurrency}</td>
                    <td className="py-2.5 pr-4">{r.shape}</td>
                    <td className={Cell}>{grouped(promptPerRequest(r))}</td>
                    <td className={Cell}>{r.requestsPerSecond.toFixed(1)}</td>
                    <td className={Cell}>{r.outputTps.toFixed(1)}</td>
                    <td className={Cell}>{Math.round(r.totalTps).toLocaleString("en-US")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Scroll>
          <P>
            Shape is the kind of request sent: short, median-length or long prompts, or a mix. Total tokens count the prompt and the reply.
            Requests a second peak at {peakRow.concurrency} at once and dip slightly at {topRow.concurrency}. Output tokens a second still rise, {grouped(peakRow.outputTps)} to{" "}
            {grouped(topRow.outputTps)}, while total tokens a second rise {pct(topRow.totalTps / peakRow.totalTps - 1)} mostly because the mix sent at {topRow.concurrency}{" "}
            carried about twice the prompt per request, {promptPerRequest(topRow)} tokens against {promptPerRequest(peakRow)}. Loading the checkpoint into vLLM took {ggufBf16Conditions.vllm.coldStartSeconds} seconds.
          </P>
        </More>
      </Section>

      <Section id="method" title="How we ran it">
        <div id="conditions" className="scroll-mt-28 lg:scroll-mt-16">
          <Rows>
            <Row label="The model">
              The{" "}
              <Go href={ggufLinks.model} className={link}>
                checkpoint
              </Go>{" "}
              was converted to BF16 GGUF and quantized {quant.length} ways with llama.cpp, all from one importance matrix, a calibration file of which numbers matter most.
            </Row>
            <Row label="The test">
              OpenGrad&apos;s {examples} confirmatory prompts, an internal held-out set rather than a public benchmark. Every file answered them in llama.cpp on the {ggufBf16Conditions.llamacpp.gpuShort} with greedy decoding (always the likeliest
              next token) and replies capped at {decoding.replyCap} tokens.
            </Row>
            <Row label="The gate">
              Call F1, precision, recall, clarification accuracy and unsupported accuracy must each reach {sharePct(gateRule.positiveShare)} of OpenGrad&apos;s original BF16
              run on vLLM. The share of needless calls may rise by at most {Math.round(gateRule.overCallSlack * 100)} point, and at least{" "}
              {sharePct(gateRule.parseValidMin)} of replies must parse. The model must also still pass OpenGrad&apos;s earlier tool-use promotion rule. A stricter release bar,
              which among other limits asks for {sharePct(releaseBar.decisionAgreement)} of decisions kept, was met by no file.
            </Row>
            <Row label="Engine">{ggufConditions.engine}</Row>
            <Row label="Hardware">One {ggufConditions.gpu}, on Modal</Row>
            <Row label="Offload">{ggufConditions.offload}</Row>
            <Row label="Batching">{ggufConditions.batch}</Row>
            <Row label="KV cache">The memory a model keeps of the conversation so far: {ggufConditions.kvCache}</Row>
            <Row label="Repetitions">{ggufConditions.repetitions} per test</Row>
            <Row label="Run date">{ggufConditions.runDate}</Row>
            <Row label="The vLLM run">
              {ggufBf16Conditions.vllm.engine}, on one {ggufBf16Conditions.vllm.gpu}, {ggufBf16Conditions.vllm.gpuMemoryGib} GiB, on Modal. {ggufBf16Conditions.vllm.maxModelLen}
              -token context, up to {ggufBf16Conditions.vllm.maxNumSeqs} sequences{ggufBf16Conditions.vllm.prefixCaching ? "" : ", prefix caching off"},{" "}
              {ggufBf16Conditions.vllm.dtype}. Run {ggufBf16Conditions.vllm.runDate}.
            </Row>
          </Rows>
        </div>
      </Section>

      <Section id="limits" title="Limits">
        <Rows>
          <Row label="Throughput">The throughput rows are single-stream llama-bench runs from an empty context.</Row>
          <Row label="Not measured">Laptop, phone and CPU throughput for these files. On a phone, where memory bandwidth is the limit, the ranking can differ.</Row>
        </Rows>
      </Section>
    </Post>
  );
}
