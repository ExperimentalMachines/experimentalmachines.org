import FactsStrip from "@/components/asic/FactsStrip";
import ServingFigure from "@/components/asic/ServingFigure";
import SpecDecodeFigure from "@/components/asic/SpecDecodeFigure";
import TrainingFigure from "@/components/asic/TrainingFigure";
import Go from "@/components/home/Go";
import { link } from "@/components/home/ui";
import Post, { Figure, Findings, More, postMetadata, Row, Rows, Section, Table } from "@/components/research/Post";
import {
  chips,
  cost,
  decision,
  endToEnd,
  fineTune,
  ladder,
  neuronLinks,
  qualityGate,
  serving,
  specBench,
  specDecode,
  sustained,
} from "@/lib/neuron";

const href = "/experiments/trainium-inferentia/";

export const metadata = postMetadata(
  href,
  "Llama 3.1 8B fine-tuned on AWS Trainium and served on Inferentia2, set against an MI300X and an H200 from a separate GPU study.",
);

const n = (v: number, d = 0) => v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const upTo1 = (v: number) => v.toLocaleString("en-US", { maximumFractionDigits: 1 });
const costName = (device: string) => (device.startsWith("inf2") ? "Inferentia2" : `an ${device.split(",")[0]}`);
const costs = cost.map((c) => `$${c.matched.toFixed(2)} on ${costName(c.device)}`);
const listed = `${costs.slice(0, -1).join(", ")} and ${costs.at(-1)}`;
// How many times an Inferentia2 token cost a GPU token, at the 32 streams all three ran and at each GPU's highest load.
const [inf2, ...gpus] = cost;
const span = (xs: number[]) => `${Math.min(...xs).toFixed(1)}× to ${Math.max(...xs).toFixed(1)}×`;
const atBest = span(gpus.map((g) => inf2.best / g.best));
// The loads Inferentia2 ran, the last being its compiled ceiling, and how many times its output each GPU wrote there.
const shared = serving.inf2.flatMap((v, i) => (v === null ? [] : [i]));
const last = shared.at(-1)!;
const top = serving.concurrency.length - 1;
const ratios = shared.flatMap((i) => [serving.mi300x[i]! / serving.inf2[i]!, serving.h200[i]! / serving.inf2[i]!]);
const gpuGap = `${Math.round(Math.min(...ratios))}× to ${Math.round(Math.max(...ratios))}×`;
const gpuAtOne = Math.min(serving.mi300xTpot[0], serving.h200Tpot[0]).toFixed(1);
const gpuAtTop = `${serving.h200Tpot[top].toFixed(1)} to ${serving.mi300xTpot[top].toFixed(1)}`;
const sec = (ms: number) => (ms / 1000).toFixed(1);
const ratio = (i: number) => ladder[i].trn2 / ladder[i].trn1!;
const trn2Gain = Math.max(...ladder.filter((r) => r.trn1).map((_, i) => ratio(i))).toFixed(1);
// The whole 645-step job at 2,048 tokens, end to end (§21.3: 2.21×), and the share of Trainium1's wall clock inside
// its timed steps: 645 × the median step over the wall clock (trn1/results/train/llama31_lora.json), 48.8%.
const wholeGain = (endToEnd.trn2 / endToEnd.trn1).toFixed(1);
const trn1InSteps = (fineTune.steps * endToEnd.trn1Timed.medianStepMs) / 1000 / endToEnd.trn1Timed.wallS;
const exampleTokens = fineTune.tokensPerStep / fineTune.accumulate;
const perMillion = (rate: number, tok: number) => (rate / (tok * 3600)) * 1e6;
const jobTokens = fineTune.steps * fineTune.tokensPerStep;
const draftGain = (specDecode.at(-1)!.tok / specDecode[0].tok).toFixed(1);
// The sweep ends at k=10, still rising by 1.4% over k=7 (REPORT-EXTENSIONS §36.2), so finding 7 says the gain nearly
// stopped rather than that drafting starts to cost more than it saves.
const knee = specDecode.at(-2)!.k;
const [gate] = qualityGate;

export default function Asic() {
  const { trn1, trn2 } = chips;
  return (
    <Post
      href={href}
      sources={[
        { label: "Code and logs", href: neuronLinks.repo },
        { label: "The GPU study", href: "/experiments/mi300x-h200/" },
        { label: "The talk", href: neuronLinks.deck },
      ]}
      sourcesNote="The talk covers the same material."
    >
      <Section id="terms" title="The chips, and the words used here">
        <Rows>
          <Row label="Trainium and Inferentia">
            AI chips rented on AWS: Trainium for training models, Inferentia for serving them. Most of this study ran on Trainium1 and Inferentia2; Trainium2, the newer
            training chip, repeated the fine-tune. The MI300X (AMD) and the H200 (NVIDIA) are datacenter GPUs.
          </Row>
          <Row label="Tokens and streams">
            A token is a piece of a word: models read and write in tokens, and tok/s means tokens a second. A stream is one request being answered, so 32 streams are 32
            replies written at once. Each stream keeps its own memory of the conversation on the chip, {serving.kvPerTokenKiB} KiB a token here, so Inferentia2&apos;s 32 GB,
            with the model loaded, has room for about {serving.kvRoom} streams of 2,048 tokens.
          </Row>
          <Row label="Two waits">
            A reply has two waits: for its first token, while the request waits its turn and the model reads the prompt, and then the time per token as it writes the rest,
            called decode.
          </Row>
          <Row label="Compiled ahead of time">
            These chips run only steps compiled in advance for fixed sizes, such as {serving.concurrency[last]} streams of 2,048 tokens. A new size needs a new compile.
          </Row>
          <Row label="Fine-tuning">
            More training on example replies, called SFT (supervised fine-tuning). LoRA trains a small add-on instead of every weight; full fine-tuning changes them all.
            Preference tuning trains on pairs of a better and a worse reply: ORPO uses the pairs alone, and DPO also needs the reference model, a frozen copy of the model that
            scores each reply. Online reinforcement learning (RL), such as GRPO and RLVR, instead has the model write replies during training and learn from scores on them.
          </Row>
          <Row label="A draft model">
            In speculative decoding, a small draft model guesses the next few tokens and the big model checks them in one step, keeping the ones it would have written.
          </Row>
        </Rows>
      </Section>

      <Section id="findings" title="What we found">
        <Findings
          items={[
            {
              headline: "A single GPU served tokens for less",
              line: `At ${serving.concurrency[last]} streams, Inferentia2's limit, a million output tokens cost ${listed} at on-demand list prices. The GPUs kept scaling to ${serving.concurrency[top]} streams, where they were ${atBest} cheaper than Inferentia2.`,
            },
            {
              headline: "Each reply ran slower than on a GPU",
              line: `Inferentia2 wrote a token every ${Math.round(serving.inf2Tpot[0])} to ${Math.round(serving.inf2Tpot[last])} ms from 1 to ${serving.concurrency[last]} streams, and held steady for 30 minutes at ${sustained.streams}; a GPU took ${gpuAtOne} ms at one stream and ${gpuAtTop} ms at ${serving.concurrency[top]}. Inferentia2's first-token wait grew from ${sec(serving.inf2Ttft[0])} to ${sec(serving.inf2Ttft[last])} s.`,
            },
            {
              headline: "LoRA fine-tuning worked, and the model learned",
              line: `A LoRA fine-tune of the 8B ran on both Trainium chips. On ${gate.chip} its loss, the error of its predictions on text it never trained on, fell from ${gate.from.toFixed(2)} to ${gate.to.toFixed(2)}. Full fine-tuning was tried only on small models, and at 1.7B fit only Trainium2.`,
            },
            {
              headline: `Trainium2 trained up to ${wholeGain}× faster`,
              line: `Per step, Trainium2 was ${ratio(0).toFixed(1)}× faster than Trainium1 at 2,048-token examples and ${ratio(1).toFixed(1)}× at 4,096, and alone fit 8,192. The whole 2,048-token job finished ${wholeGain}× sooner, because Trainium1 spent ${Math.round((1 - trn1InSteps) * 100)}% of that job outside the timed training steps.`,
            },
            {
              headline: "Trainium2 was cheaper per token only with its block kept busy",
              line: `Over the whole fine-tune, a million training tokens cost $${perMillion(trn1.rate, endToEnd.trn1).toFixed(2)} on Trainium1. Trainium2 came as a prepaid 24-hour block: $${perMillion(trn2.rate, endToEnd.trn2).toFixed(2)} a million if the block was kept fully busy, or $${(endToEnd.block / (jobTokens / 1e6)).toFixed(2)} with the whole $${endToEnd.block} charged to this one job.`,
            },
            {
              headline: "Online RL was blocked by the software",
              line: "Online RL could not run: the training library's model has no way to write replies. The study calls it a gap in the library that no bigger budget or newer chip would close.",
            },
            {
              headline: `A small draft model made one stream ${draftGain}× faster`,
              line: `With Llama 3.2 1B drafting for the 8B, one stream on Trainium1 went from ${n(specDecode[0].tok, 1)} to ${n(specDecode.at(-1)!.tok, 1)} tok/s. Decoding was greedy, so in principle the reply was the 8B's own. The gain nearly stopped past ${knee} draft tokens a step, as fewer drafts were accepted.`,
            },
          ]}
        />
      </Section>

      <Section id="results" title="The results">
        <Figure
          id="serving"
          title="The GPUs kept scaling past Inferentia2's 32 streams, and cost less per token"
          lede={`Total output tok/s as streams are added, on log scales where each gridline is 10×, and what a million output tokens cost. At every load all three ran, the GPUs wrote ${gpuGap} Inferentia2's output.`}
        >
          <ServingFigure />
        </Figure>
        <Figure
          id="training"
          title={`Trainium2 fine-tuned up to ${trn2Gain}× faster per step, and only it fit 8,192-token examples`}
          lede="Training speed for one LoRA fine-tune of Llama 3.1 8B at three example lengths, what the whole job cost, and what each kind of training did on Trainium1."
        >
          <TrainingFigure />
        </Figure>
        <Figure
          id="specdec"
          title="One stream with and without a 1B draft model"
          lede="Here a Llama 3.2 1B drafts for the 8B."
        >
          <SpecDecodeFigure />
        </Figure>
        <Figure id="facts" title={`The fine-tune needed no recompile and learned; serving held steady for 30 minutes at ${sustained.streams} streams`}>
          <FactsStrip />
        </Figure>
        <Figure id="fit" title="Fine-tuning fit well; serving at the lowest cost did not">
          <Table label="Where it fit" head={["Workload", "Verdict"]} rows={decision.map((d) => [d[0], d[1]])} min="20rem" />
        </Figure>
        <More id="numbers" title="Every number" summary="Inferentia2's serving sweep, the GPU sweep, cost, the training ladder and the draft-model sweep, as tables">
          <Table
            label="Inferentia2 serving"
            head={["Streams", "Output tok/s", "First token, median ms", "Per token, median ms", "NeuronCores busy"]}
            right={[1, 2, 3, 4]}
            rows={shared.map((i) => [
              serving.concurrency[i],
              n(serving.inf2[i]!, 1),
              n(serving.inf2Ttft[i]),
              n(serving.inf2Tpot[i], 1),
              `${n(serving.inf2Busy[i], 1)}%`,
            ])}
          />
          <Table
            label="GPU serving, from the GPU study"
            head={["Streams", "MI300X tok/s", "H200 tok/s", "MI300X ms per token", "H200 ms per token"]}
            right={[1, 2, 3, 4]}
            rows={serving.concurrency.map((c, i) => [c, n(serving.mi300x[i]!), n(serving.h200[i]!), n(serving.mi300xTpot[i], 2), n(serving.h200Tpot[i], 2)])}
          />
          <Table
            label="Cost per million output tokens"
            head={["Device", "$ per hour", "tok/s at 32 streams", "$ at 32 streams", "Highest load, tok/s", "$ there"]}
            right={[1, 2, 3, 4, 5]}
            rows={cost.map((c) => [
              c.device,
              c.rate.toFixed(c.rate < 1 ? 4 : 2),
              upTo1(c.matchedTok),
              c.matched.toFixed(3),
              `${upTo1(c.bestTok)} at ${c.bestAt}`,
              c.best.toFixed(3),
            ])}
          />
          <Table
            label="Fine-tune speed"
            head={["Example length", `${trn1.name} tok/s`, `${trn2.name} tok/s`, `${trn2.name} against ${trn1.name}`]}
            right={[1, 2, 3]}
            min="30rem"
            rows={[
              ...ladder.map((r) => [
                `${n(r.seq)} tokens, steady state`,
                r.trn1 === null ? "does not fit" : n(r.trn1, 1),
                n(r.trn2, 1),
                r.trn1 === null ? "" : `${(r.trn2 / r.trn1).toFixed(2)}×`,
              ]),
              [`Whole ${fineTune.steps}-step job at 2,048, end to end`, n(endToEnd.trn1, 1), n(endToEnd.trn2, 1), `${(endToEnd.trn2 / endToEnd.trn1).toFixed(2)}×`],
            ]}
          />
          <Table
            label="Draft model, one stream on Trainium1"
            head={["Draft tokens a step", "tok/s", "Speed-up", "Accepted"]}
            right={[1, 2, 3]}
            min="26rem"
            rows={specDecode.map((d) => [d.k, n(d.tok, 2), `${(d.tok / specDecode[0].tok).toFixed(3)}×`, d.agreement === null ? "" : `${d.agreement}%`])}
          />
        </More>
      </Section>

      <Section id="method" title="How we ran it">
        <Rows>
          <Row label="Machines">
            One {trn1.instance} (one Trainium1, {trn1.hbm} GB, ${trn1.rate}/hr) fine-tunes the model and runs the draft-model test, and one inf2.xlarge (one Inferentia2, 32 GB,
            ${inf2.rate.toFixed(2)}/hr) serves it, both on demand in {trn1.region}. One {trn2.instance} (one Trainium2, {trn2.hbm} GB) in {trn2.region} repeats the fine-tune. It
            came as a prepaid Capacity Block, 24 hours being the shortest sold, because no on-demand capacity was ever available: ${endToEnd.block}, or ${trn2.rate}/hr.
          </Row>
          <Row label="Fine-tune">
            Llama 3.1 8B Instruct, LoRA rank {fineTune.rank}, on the {fineTune.dataset} instruction set packed into {n(exampleTokens)}-token examples: {fineTune.steps} steps
            over {fineTune.epochs} epochs, each step {fineTune.accumulate} examples fed one at a time, {n(jobTokens)} tokens in all. The model is split across {trn1.cores}{" "}
            cores on Trainium1 and {trn2.cores} on Trainium2, each chip&apos;s working default.
          </Row>
          <Row label="Serving">
            vLLM 0.16 with NxD Inference 0.10, AWS&apos;s library for running models on these chips, compiled for {serving.concurrency[last]} streams of 2,048 tokens. Each request sends exactly 1,024 tokens and asks for
            1,024, from a client on the same machine. Times are medians.
          </Row>
          <Row label="Draft model">
            On the Trainium1 through NxD Inference&apos;s fused speculation, one stream, greedy, over Spec-Bench&apos;s {specBench.prompts} prompts in {specBench.categories}{" "}
            categories.
          </Row>
          <Row label="GPU points">
            They come from the{" "}
            <Go href="/experiments/mi300x-h200/" className={link}>
              MI300X and H200 study
            </Go>
            , which used the same model, request shape and measures on vLLM 0.26.
          </Row>
          <Row label="Repeats">
            One run per point. Three seeds on one Trainium1, and the same fine-tune on two physical Trainium2 chips, agreed within 2.4%, so smaller differences are noise.
          </Row>
          <Row label="Evidence">
            Every number has a committed log in{" "}
            <Go href={neuronLinks.repo} className={link}>
              torchneuronx
            </Go>
            , the study&apos;s own repository. The instances were terminated on 2026-08-26, and the analysis re-runs from the committed results with no AWS account.
          </Row>
        </Rows>
      </Section>

      <Section id="limits" title="Limits">
        <Rows>
          <Row label="Two studies">
            The Neuron and GPU numbers come from separate studies that differ in the ways listed under the{" "}
            <a href="#serving" className={link}>
              first figure
            </a>
            . Inferentia2&apos;s vLLM was ten versions older than the GPUs&apos;, so part of its gap may be older software.
          </Row>
          <Row label="A virtual GPU">The GPU study reached its MI300X through a virtual function, not bare metal, and calls that its largest caveat.</Row>
          <Row label="Flat time per token">
            The study reads the flat {Math.round(serving.inf2Tpot[0])} to {Math.round(serving.inf2Tpot[last])} ms as decode reading the whole model from memory once a step,
            however many streams share it. A step compiled for {serving.concurrency[last]} streams that runs at every load would look the same: the NeuronCores, the chip&apos;s
            compute units, were {serving.inf2Busy[0]}% busy at one stream. The two were not told apart.
          </Row>
          <Row label="MFU left out">
            The study also reported MFU, the share of the chip&apos;s peak arithmetic a run used. Its own audit found that figure unreliable (counted in full, one run came to 97
            to 107% of peak), so this page leaves it out.
          </Row>
          <Row label="One chip each, as set up">
            The speed-ups compare each chip as set up, not the silicon alone. Trainium2 on {trn1.cores} cores was not run.
          </Row>
        </Rows>
      </Section>
    </Post>
  );
}
