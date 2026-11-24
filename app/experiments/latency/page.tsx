import { Fragment } from "react";
import Go from "@/components/home/Go";
import { link } from "@/components/home/ui";
import LatencyFigures from "@/components/openweights/LatencyFigures";
import { Scroll, SwipeHint, th, thNum } from "@/components/openweights/pd-parts";
import Post, { Figure, Findings, P, postMetadata, Row, Rows, Section } from "@/components/research/Post";
import { latencyChips, latencyEightBit, latencyLinks, latencyModels, latencyPassRates, latencyPromptTokens, latencyQuality, latencyRepeats } from "@/lib/openweights-latency";

const href = "/experiments/latency/";

export const metadata = postMetadata(
  href,
  "Median prompt-reading time and time per output token for five small models on five phone chips, in llama.cpp and ExecuTorch, from 60 to 90 benchmark prompts per cell.",
);

const models = latencyModels;
const chips = latencyChips;
// "2.0 to 3.7", or one number when the two ends agree.
const range = (xs: number[], d = 0) => (Math.min(...xs).toFixed(d) === Math.max(...xs).toFixed(d) ? Math.min(...xs).toFixed(d) : `${Math.min(...xs).toFixed(d)} to ${Math.max(...xs).toFixed(d)}`);
const and = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

const cells = models.flatMap((m) => m.et.map((et, i) => ({ model: m.name, chip: chips[i].name, et, llama: m.llama[i] })));
const sooner = cells.filter((c) => c.et.ttft < c.llama.ttft).length;
const fasterDecode = cells.filter((c) => c.et.tpot < c.llama.tpot).length;
// The same counts without the one pair whose llama.cpp file is 8-bit.
const fourBit = cells.filter((c) => c.model !== latencyEightBit);
const soonerFour = fourBit.filter((c) => c.et.ttft < c.llama.ttft).length;
const fasterFour = fourBit.filter((c) => c.et.tpot < c.llama.tpot).length;

// Finding 1: for each model ExecuTorch won on every chip, how many times as long llama.cpp took to read the
// prompt; for the others, the chips llama.cpp won.
const allWon = models.filter((m) => m.et.every((e, i) => e.ttft < m.llama[i].ttft));
const shorter = allWon.map((m, k) => `${range(m.llama.map((l, i) => l.ttft / m.et[i].ttft), 1)}${k === 0 ? " times as long as ExecuTorch" : ""} for ${m.name}`);
const llamaWon = models
  .filter((m) => !allWon.includes(m))
  .map((m) => {
    const won = chips.filter((_, i) => m.llama[i].ttft < m.et[i].ttft);
    return `${m.name} ${won.length === chips.length ? "everywhere" : `on the ${and(won.map((c) => c.short))}`}`;
  });

// Finding 2: the chip where the two runtimes' time per token is furthest apart, on average over the five models.
// Under 60% of ExecuTorch's speed counts as about half: on that chip, 43 to 51% for four models, 69% for Llama 3.2.
const tpotGap = chips.map((_, i) => models.reduce((s, m) => s + m.llama[i].tpot / m.et[i].tpot, 0) / models.length);
const widest = tpotGap.indexOf(Math.max(...tpotGap));
const widestHalf = models.filter((m) => m.et[widest].tpot / m.llama[widest].tpot < 0.6).length;

// Finding 3: SmolLM3's prompt-reading time on ExecuTorch as a multiple of llama.cpp's, its prompt-reading speed as
// a share of llama.cpp's, and how many more tokens ExecuTorch was given for the same questions.
const smol = models.find((m) => m.name === "SmolLM3 3B")!;
const smolTimes = smol.et.map((e, i) => e.ttft / smol.llama[i].ttft);
const smolShares = smol.et.map((e, i) => (100 * e.prefill) / smol.llama[i].prefill);
const smolTokens = latencyPromptTokens.find((t) => t.name === smol.name)!;

// Prompt lengths: the models whose two runtimes saw about the same number of tokens, and those that didn't.
const tokenGap = (t: (typeof latencyPromptTokens)[number]) => t.et / t.llama >= 1.2;
const tokensClose = Math.max(...latencyPromptTokens.filter((t) => !tokenGap(t)).map((t) => Math.abs(t.et - t.llama)));
const tokensApart = latencyPromptTokens.filter(tokenGap);

// How far a median moved between two runs of the same file on the same phone, the largest of five repeats: one
// pass can't separate two setups closer than this. Prompt reading takes the larger of its time and speed shifts.
const shift = (a: number, b: number) => Math.abs(b - a) / a;
const promptNoise = Math.max(...latencyRepeats.flatMap((r) => [shift(r.a.ttft, r.b.ttft), shift(r.a.pre, r.b.pre)]));
const tokenNoise = Math.max(...latencyRepeats.map((r) => shift(r.a.tpot, r.b.tpot)));
const pct = (x: number) => Math.round(100 * x);
const within = (a: number, b: number, noise: number) => Math.max(a, b) / Math.min(a, b) - 1 <= noise;
const evenPairs = cells.reduce(
  (n, c) =>
    n +
    [within(c.llama.ttft, c.et.ttft, promptNoise), within(c.llama.prefill, c.et.prefill, promptNoise), within(c.llama.tpot, c.et.tpot, tokenNoise)].filter(Boolean)
      .length,
  0,
);

// Prompt-reading speed is a rate, so its winner is the higher number while the two times are won by the lower. A
// gap within a repeat run's spread marks neither, so bold always means one runtime was clearly faster.
const better = (a: number, b: number, higher: boolean, noise: number) => (within(a, b, noise) ? [false, false] : higher ? [a > b, b > a] : [a < b, b < a]);
// ExecuTorch wins that findings 1 and 2 count but the table leaves plain, being within a repeat run's spread.
const plainPrompt = cells.filter((c) => c.et.ttft < c.llama.ttft && within(c.llama.ttft, c.et.ttft, promptNoise));
const plainToken = cells.filter((c) => c.et.tpot < c.llama.tpot && within(c.llama.tpot, c.et.tpot, tokenNoise));
const word = (n: number) => ["none", "one", "two", "three", "four", "five"][n] ?? String(n);
const named = (cs: typeof cells) => cs.map((c) => `${c.model}, ${c.chip}`).join("; ");

// Pass rates summed over the five chips: the model and test pairs where ExecuTorch's file passed fewer prompts.
const sum = (xs: number[]) => xs.reduce((s, x) => s + x, 0);
const etFewer = latencyPassRates.filter((r) => sum(r.et) < sum(r.llama)).length;

const q = latencyQuality;
const stick = "sticky left-0 z-[1] bg-[var(--surface,#ffffff)]";

export default function Latency() {
  return (
    <Post
      href={href}
      sources={[
        { label: "Benchmark matrix, with pass rates", href: latencyLinks.matrix },
        { label: "OpenWeights", href: "/openweights/" },
      ]}
    >
      <Section id="engines" title="Two engines, two waits">
        <P>
          llama.cpp and ExecuTorch are two engines that run a language model on a phone&apos;s own processor. The OpenWeights Android app ships both. A model reads and writes text in tokens, which are pieces of words. It is mostly a large set of learned numbers, its weights, which the engine reads through again for
          every token it writes.
        </P>
        <P>
          A reply has two waits. First the engine reads the whole prompt (prefill): the prompt-reading time, from the engine&apos;s own timer, or as a speed, in tokens read a second.
          Then it writes the reply one token at a time (decode): the time per token, which sets how fast the reply streams. Neither counts the app&apos;s own work around them.
        </P>
        <P>
          This page times speed only (see Limits). The{" "}
          <Go href="/experiments/dimensity-9300-snapdragon-8-gen-3/#phases" className={link}>
            Dimensity 9300+ post
          </Go>{" "}
          draws the two waits.
        </P>
      </Section>

      <Section id="findings" title="What we found">
        <Findings
          items={[
            {
              headline: `${sooner} of ${cells.length} model and chip pairs read the prompt sooner on ExecuTorch`,
              line: `llama.cpp took ${and(shorter)}, but won ${llamaWon.join(", and ")}.`,
            },
            {
              headline: `${fasterDecode} of ${cells.length} wrote the reply faster on ExecuTorch`,
              line: `Time per token was furthest apart on the ${chips[widest].name}, where llama.cpp wrote at about half ExecuTorch's speed for ${widestHalf} of ${models.length} models. Why is unknown: the 8 Elite and Exynos 2400, in the same remote phone lab, show smaller gaps.`,
            },
            {
              headline: `SmolLM3 took ${range(smolTimes)} times as long to read the prompt on ExecuTorch`,
              line: `The same questions came to ${(smolTokens.et / smolTokens.llama).toFixed(1)} times as many tokens at the median on ExecuTorch, and the reports don't say why. Per token, ExecuTorch still read at ${range(smolShares)}% of llama.cpp's speed.`,
            },
            {
              headline: `${latencyEightBit} is not a like-for-like pair`,
              line: `Its llama.cpp file stores weights in 8 bits and every other file in 4, so llama.cpp had more to read for each reply token. Leave it out and ExecuTorch read the prompt sooner in ${soonerFour} of ${fourBit.length} pairs and wrote faster in ${fasterFour} of ${fourBit.length}.`,
            },
          ]}
        />
      </Section>

      <Section id="results" title="The results">
        <Figure
          id="figures"
          title="Every model on every chip"
          lede="Each line joins a pair's llama.cpp dot to its ExecuTorch ring, and further left is faster in both columns. Both scales are logarithmic, so equal gaps are equal ratios. A note on a model's name says how its pair differs."
        >
          <LatencyFigures />
        </Figure>
        <Figure
          id="numbers"
          title="Every number"
          lede={`Medians per model and chip, llama.cpp beside ExecuTorch. Bold blue marks the faster runtime where the gap is wider than a repeat run of one file moved its median. Closer pairs are left plain, among them ${word(plainPrompt.length)} of finding 1's ${sooner} (${named(plainPrompt)}) and ${word(plainToken.length)} of finding 2's ${fasterDecode} (${named(plainToken)}).`}
        >
          <SwipeHint />
          <Scroll label="Latency table">
            <table className="w-full min-w-[36rem] border-collapse text-sm tabular-nums sm:min-w-[40rem]">
              <colgroup>
                <col />
              </colgroup>
              <colgroup span={2} />
              <colgroup span={2} />
              <colgroup span={2} />
              <thead>
                <tr>
                  <th scope="col" className={`${th} ${stick} align-bottom`} rowSpan={2}>
                    Chip
                  </th>
                  {["Prompt-reading time, s", "Prompt-reading speed, tok/s", "Time per token, ms"].map((h) => (
                    <th key={h} scope="colgroup" colSpan={2} className="border-b border-rule pb-2 pl-6 text-right text-xs font-medium text-ink">
                      {h}
                    </th>
                  ))}
                </tr>
                <tr>
                  {[0, 1, 2].map((k) => (
                    <Fragment key={k}>
                      <th scope="col" className={`${thNum} pl-6 pt-2`}>
                        llama.cpp
                      </th>
                      <th scope="col" className={`${thNum} pt-2`}>
                        ExecuTorch
                      </th>
                    </Fragment>
                  ))}
                </tr>
              </thead>
              {models.map((m) => (
                <tbody key={m.name} className="border-t border-rule">
                  <tr>
                    <th scope="rowgroup" colSpan={7} className="pb-1 pt-4 text-left text-sm font-medium">
                      <span className={`${stick} inline-block pr-3`}>{m.name}</span>
                    </th>
                  </tr>
                  {chips.map((c, i) => {
                    const [l, e] = [m.llama[i], m.et[i]];
                    const row: [number, number, string, string, boolean, number][] = [
                      [l.ttft, e.ttft, l.ttft.toFixed(2), e.ttft.toFixed(2), false, promptNoise],
                      [l.prefill, e.prefill, String(l.prefill), String(e.prefill), true, promptNoise],
                      [l.tpot, e.tpot, String(l.tpot), String(e.tpot), false, tokenNoise],
                    ];
                    return (
                      <tr key={c.name}>
                        <th scope="row" className={`whitespace-nowrap py-1.5 pr-4 text-left font-normal text-ink-soft ${stick}`}>
                          <span className="sm:hidden">{c.short}</span>
                          <span className="hidden sm:inline">{c.name}</span>
                        </th>
                        {row.map(([a, b, sa, sb, higher, noise], k) => {
                          const [wa, wb] = better(a, b, higher, noise);
                          return (
                            <Fragment key={k}>
                              <td className={`py-1.5 pl-6 pr-4 text-right ${wa ? "font-medium text-blue-deep" : ""}`}>
                                {sa}
                                {wa && <span className="sr-only">, faster</span>}
                              </td>
                              <td className={`py-1.5 pr-4 text-right ${wb ? "font-medium text-blue-deep" : ""}`}>
                                {sb}
                                {wb && <span className="sr-only">, faster</span>}
                              </td>
                            </Fragment>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              ))}
            </table>
          </Scroll>
        </Figure>
      </Section>

      <Section id="method" title="How we ran it">
        <Rows>
          <Row label="Prompts">
            The same 90 prompts: 30 GSM8K maths problems, 30 IFEval instruction-following prompts and 30 BFCL function-calling prompts, except that Gemma 3 skips BFCL, having no
            tool syntax. So 60 to 90 per model and chip, 19 to 772 tokens long and 92 at the median, with the likeliest next token always taken, thinking off (these models can
            reason at length before they answer), and replies capped at 640 tokens, BFCL&apos;s at 384. The two runtimes&apos; token counts matched to within {tokensClose} at the
            median, except for {and(tokensApart.map((t) => `${t.name} (${t.et} on ExecuTorch, ${t.llama} on llama.cpp)`))}.
          </Row>
          <Row label="Files">
            Each runtime ran its own file format, quantized (its numbers stored in fewer bits: smaller and faster, at some cost in accuracy). llama.cpp ran 4-bit GGUF files
            (Q4_K_M), except Qwen3 at 8 bits (Q8_0). ExecuTorch ran exports for its CPU backend, XNNPACK, with 4-bit weights and 8-bit activations, the numbers passed from layer to
            layer: react-native-executorch&apos;s exports for LFM2.5 (8da4w) and Llama 3.2 (SpinQuant), and for the other three, files the reports name only as INT8-INT4, with no
            publisher or revision. So each pair compares a whole setup, file and runtime, not the runtime alone.
          </Row>
          <Row label="Phones">
            One phone per chip. The benchmark matrix labels the Dimensity 9500s as D9400, and it lists a sixth chip, the Exynos 2500, which has no SmolLM3 run and is left out here.
          </Row>
          <Row label="Runs">
            One pass per model, chip and runtime with no repeats, on 3 and 4 September 2026. On 7 September, five ExecuTorch files on two phones were each run twice (in the{" "}
            <Go href="/experiments/reruns/" className={link}>
              reruns post
            </Go>
            ), none of them a llama.cpp file. Their medians moved by up to {pct(promptNoise)}% for prompt reading and {pct(tokenNoise)}% per token. {evenPairs} of the table&apos;s {cells.length * 3} pairs of
            numbers are closer than that.
          </Row>
          <Row label="Phone time">
            29 hours in all, plus loading and Test Lab queueing. Generation time per run ran from 6 minutes (LFM2.5-1.2B on ExecuTorch, 8 Elite) to about 100 minutes (SmolLM3 on
            llama.cpp, Tensor G5).
          </Row>
        </Rows>
      </Section>

      <Section id="limits" title="Limits">
        <Rows>
          <Row label="What it is for">Comparing how fast the two runtimes the app ships run each model on a given phone. Picking one also needs the pass rates below.</Row>
          <Row label="Speed, not answers">
            Summed over the five chips, ExecuTorch&apos;s files passed fewer prompts than llama.cpp&apos;s in {etFewer} of the {latencyPassRates.length} model and test pairs. The
            worst: ExecuTorch&apos;s Gemma 3 file solved {range(q.gemmaMaths.et)} of {q.of} GSM8K maths problems against llama.cpp&apos;s {range(q.gemmaMaths.llama)}, and
            llama.cpp&apos;s SmolLM3 file got {range(q.smolCalls.llama)} of {q.of} BFCL function calls right against ExecuTorch&apos;s {range(q.smolCalls.et)}. A speed win for those
            setups is no reason to pick them. Every pass rate is in the repository&apos;s{" "}
            <Go href={latencyLinks.matrix} className={link}>
              benchmark matrix
            </Go>
            .
          </Row>
          <Row label="Not the same tokens">
            For {and(tokensApart.map((t) => t.name))}, ExecuTorch&apos;s prompt-reading time covers more tokens, so the speed column, per token, is the fairer comparison. A fair SmolLM3 timing needs both runtimes to see the same tokens, which this page doesn&apos;t have.
          </Row>
          <Row label="Not matched conditions">
            The Dimensity 9500s ran in hand under a desk fan. The Snapdragon 8 Gen 3 ran on Qualcomm Device Cloud and the 8 Elite, Tensor G5 and Exynos 2400 on Firebase Test Lab,
            racked, where phones throttle (slow themselves down to cool off) within about 40 seconds. A slower run lasts longer, so more of it is throttled.
          </Row>
          <Row label="Not recorded">
            The reports don&apos;t record either runtime&apos;s version, thread count or core pinning, whether llama.cpp used the GPU, any warm-up, or which runtime ran first on each
            phone.
          </Row>
        </Rows>
      </Section>
    </Post>
  );
}
