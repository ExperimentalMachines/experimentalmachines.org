import Go from "@/components/home/Go";
import { link } from "@/components/home/ui";
import { RerunsCapFigures, RerunsMemoryFigure, RerunsRepeatFigure } from "@/components/openweights/RerunsFigures";
import Post, { Figure, Findings, More, Note, postMetadata, Row, Rows, Section, Table } from "@/components/research/Post";
import {
  guardThresholdGb,
  heimdallLog,
  miuiLog,
  qwen32k,
  qwen32kKvMb,
  repeatDrift,
  repeatSwing,
  rerunsCaps,
  rerunsControls,
  rerunsCut640,
  rerunsCuts,
  rerunsKills,
  rerunsLinks,
  rerunsOrder,
  rerunsPhones,
  rerunsTiming,
  type RerunsPhoneId,
} from "@/lib/openweights-reruns";

const href = "/experiments/reruns/";

export const metadata = postMetadata(
  href,
  "After the window matrix was published, every cell was checked for a failed or noisy run, and three things were rerun the same day: the 2.6B at a 2048-token reply cap, same-file repeats, and Qwen3 32k with a log.",
);

const warn = "text-[#b4452b]";

const Code = ({ children }: { children: React.ReactNode }) => <code className="font-mono text-[0.9em] text-ink">{children}</code>;

const name = (id: RerunsPhoneId) => rerunsPhones.find((p) => p.id === id)!.name;
const win = (s: string) => parseInt(s);
const byPhone = <T extends { phone: RerunsPhoneId; window: string }>(arr: T[]) =>
  [...arr].sort((a, b) => rerunsOrder.indexOf(a.phone) - rerunsOrder.indexOf(b.phone) || win(a.window) - win(b.window));

// Every number the prose quotes, computed from the data module.
const n = (s: string) => parseInt(s, 10);
const span = (xs: number[]) => {
  const lo = Math.min(...xs);
  const hi = Math.max(...xs);
  return lo === hi ? `${lo}` : `${lo} to ${hi}`;
};
const gsm640 = span(rerunsCaps.map((r) => n(r.gsm8k_640)));
const gsm2048 = span(rerunsCaps.map((r) => n(r.gsm8k_2048)));
const ife640 = span(rerunsCaps.map((r) => n(r.ifeval_640)));
const ife2048 = span(rerunsCaps.map((r) => n(r.ifeval_2048)));
const ifeGain = span(rerunsCaps.map((r) => n(r.ifeval_2048) - n(r.ifeval_640)));
const stillCut = span(rerunsCuts.map((c) => c.edge + c.cap));

// The Dimensity, the one phone run at 2k, against its own 32k cell.
const capCell = (w: string) => rerunsCaps.find((r) => r.phone === "D9500s" && r.window === w)!;
const cutCell = (w: string) => rerunsCuts.find((r) => r.phone === "D9500s" && r.window === w)!;
const [c2k, c32k] = [capCell("2k"), capCell("32k")];
const gradeGap = Math.max(Math.abs(n(c2k.gsm8k_2048) - n(c32k.gsm8k_2048)), Math.abs(n(c2k.ifeval_2048) - n(c32k.ifeval_2048)));
const windowCut2k = cutCell("2k").edge;
const capCut32k = cutCell("32k").cap;

// The same-file controls.
const exynosRepeat = rerunsControls.find((r) => r.phone === "Exynos 2400")!;
const rawSpan = span(rerunsControls.map((r) => r.raw));
const repeat26 = rerunsControls.find((r) => r.model === "LFM2.5-2.6B")!;
const steady = repeatDrift.filter((r) => Math.max(...r.drift.map(Math.abs)) <= 0.04);
const drifted = repeatDrift.filter((r) => !steady.includes(r)).flatMap((r) => r.drift);
const pct = (x: number) => Math.round(100 * x);
// Small counts in words, as the prose writes them.
const word = (k: number) => ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"][k] ?? `${k}`;

// Qwen3 32k and the memory guards.
const stopped = rerunsKills.filter((r) => r.prompts < 90);
const finished = rerunsKills.find((r) => r.prompts === 90)!;
const stoppedRam = [...new Set(stopped.map((r) => r.ram))].join(" and ");
const gb = (mb: number) => (mb / 1000).toFixed(1);
const addedControls = rerunsControls.filter((r) => r.added);
const cap = (t: string) => t[0].toUpperCase() + t.slice(1);

const phoneList = rerunsOrder.map((id) => {
  const p = rerunsPhones.find((x) => x.id === id)!;
  return `${p.name} (${p.device})`;
});

// Wall clock per run; minutes where the POCO's runs are summed for the cost.
const wallClock: [string, string, string, number | null][] = [
  ["Qwen3 32k with a log", "Dimensity 9500s, in hand", "2 min, killed", 2],
  ["2.6B 2k repeat, 90 prompts", "Dimensity 9500s, in hand", "48 min", 48],
  ["2.6B 2k at 2048, 60 prompts", "Dimensity 9500s, in hand", "80 min", 80],
  ["2.6B 32k at 2048, 60 prompts", "Dimensity 9500s, in hand", "66 min", 66],
  ["2.6B 4k and 32k at 2048, 1.2B 4k repeat", "Test Lab, 3 phones", "22 launches, 12:40 to 18:51", null],
];
const pocoMinutes = wallClock.reduce((s, r) => s + (r[3] ?? 0), 0);
const pocoTime = `${Math.floor(pocoMinutes / 60)} h ${pocoMinutes % 60} min`;

const verdicts = [
  {
    headline: "The 640-token cap held the 2.6B back",
    line: `At 2048 tokens it scored ${gsm2048} of 30 on GSM8K and ${ife2048} on IFEval, against ${gsm640} and ${ife640} at 640. Still, ${stillCut} in 60 were cut, so these are floors.`,
  },
  {
    headline: `A 2k window cut ${windowCut2k} replies, not the grades`,
    line: `On the Dimensity 9500s, the only phone run at 2k, ${windowCut2k} of 60 replies filled the window, yet its grades stayed within ${gradeGap} of its 32k grades, where the reply cap cut ${capCut32k} replies anyway.`,
  },
  {
    headline: "Greedy runs did not repeat",
    line: `Run twice on the Exynos 2400, a 1.2B file gave identical replies on ${exynosRepeat.raw} of ${exynosRepeat.n} prompts; the runtime varied run to run, for reasons not found. Grades moved up to ${repeatSwing} of 30, against the cap's IFEval gain of ${ifeGain}.`,
  },
  {
    headline: `Two memory guards, one ${guardThresholdGb} GB threshold`,
    line: `Qwen3 1.7B at 32k was stopped on the ${word(stopped.length)} ${stoppedRam} GB phones; Xiaomi's MIUI and Samsung's Heimdall both logged a ${guardThresholdGb} GB threshold. The ${finished.ram} GB Pixel, which runs neither guard, finished, so RAM alone is not shown to be why.`,
  },
];

export default function Reruns() {
  return (
    <Post
      href={href}
      related={["/experiments/window/", "/experiments/latency/", "/experiments/prefill-decode/"]}
      sources={[
        { label: "The note", href: rerunsLinks.note },
        { label: "Raw and graded reports", href: rerunsLinks.results },
        { label: "Qwen3-1.7B exports on Hugging Face", href: rerunsLinks.qwen3 },
        { label: "Source on GitHub", href: "https://github.com/ExperimentalMachines/openweights" },
      ]}
      sourcesNote={
        <>
          Under the results folder, the capped rerun is in <Code>-cap2048</Code> files, continued sets are <Code>@n</Code>, second runs have a <Code>repeat-</Code> prefix, and the
          POCO&apos;s kill evidence is under <Code>qwen3-32k-poco-rerun/</Code>. The LFM2.5-2.6B and LFM2.5-1.2B exports were also published on Hugging Face.
        </>
      }
    >
      <Section id="setup" title="What was rerun">
        <Rows>
          <Row label="The study it checks">
            <Go href="/experiments/window/" className={link}>
              Does the exported window matter?
            </Go>{" "}
            ran three small models at several context windows on four phones. The day it was published, every cell was checked for a failed or noisy run, and the three things
            left in doubt were rerun: the 2.6B&apos;s grades; a Qwen3 run that had died without a recorded cause; and whether a second
            run of one file varies on another phone as much as it had on the POCO.
          </Row>
          <Row label="Models and windows">
            LFM2.5-2.6B, LFM2.5-1.2B and Qwen3-1.7B, where B means billions of parameters. Each was exported, compiled for the ExecuTorch runtime, once per context window: how
            much text, prompt and reply together, it can hold at once. Text is counted in tokens, small pieces of a word, and a 2k window holds 2,048 of them. A cell is one
            export on one phone.
          </Row>
          <Row label="Phones">
            Named by their chips, as on the charts: {phoneList.slice(0, -1).join(", ")} and {phoneList[phoneList.length - 1]}. The POCO was in hand; the other three were
            rented on Google&apos;s Firebase Test Lab.
          </Row>
          <Row label="Tests">
            Per cell, 30 GSM8K grade-school maths problems, 30 IFEval instruction-following prompts and 30 BFCL tool-calling prompts, each passed or failed. Decoding was greedy: the
            likeliest next token every time, so a second run of a file should repeat the first exactly. {cap(word(rerunsControls.length))} files were run twice, the controls:{" "}
            {word(rerunsControls.length - addedControls.length)} in the window study, on the POCO, and {word(addedControls.length)} in these reruns,{" "}
            {addedControls.map((r) => `the ${r.model} on the ${r.phone === "D9500s" ? "POCO" : name(r.phone)}`).join(" and ")}.
          </Row>
          <Row label="Memory guards">
            Software from a phone&apos;s maker that stops an app whose memory passes a limit: Heimdall on Samsung&apos;s phones, MIUI&apos;s on Xiaomi&apos;s, which include
            the POCO.
          </Row>
        </Rows>
      </Section>

      <Section id="findings" title="What we found">
        <Findings items={verdicts} />
      </Section>

      <Section id="results" title="The results">
        <Figure id="cap" title="The 2.6B under two reply caps">
          <RerunsCapFigures />
        </Figure>

        <Figure id="repeats" title="Same file, run twice">
          <RerunsRepeatFigure />
          <div className="mt-10">
            <Rows>
              <Row label="What the repeats mean">
                The five controls matched token for token on only {rawSpan} of 90 prompts. The window study&apos;s note records that the runtime was not deterministic run to
                run on these phones, so a difference of a few prompts between two cells can be noise. The 2.6B&apos;s repeat ran at the old 640 cap, so its {repeat26.raw} of{" "}
                {repeat26.n} identical raw streams says little; its shown text matched on {repeat26.content}, all of them BFCL replies with no text besides
                the call.
              </Row>
              <Row label="Timing">
                The 2048-cap reruns used 60 prompts and left out BFCL&apos;s long function lists, so their timings do not compare with the original runs&apos;. Of the five
                repeats, {word(steady.length)} agreed within 4% on both prompt reading and reply writing; the other {word(repeatDrift.length - steady.length)} were{" "}
                {pct(Math.min(...drifted))} to {pct(Math.max(...drifted))}% slower the second time. Every timing is in the tables below.
              </Row>
            </Rows>
          </div>
        </Figure>

        <Figure id="memory" title="Qwen3-1.7B at 32k and the memory guards">
          <RerunsMemoryFigure />
          <div className="mt-10">
            <Rows>
              <Row label="Two guards, one threshold">
                Samsung&apos;s Heimdall wrote &quot;Trigger Global kill before GC. (Usage={heimdallLog.usedKb}KB Threshold={heimdallLog.thresholdKb}KB SCAN_VERSION=1)&quot; on
                the S24+; the window study&apos;s note says it stopped the S25 Ultra the same way. MIUI on the POCO wrote &quot;used too many pss resource,pss
                used:{miuiLog.usedKb}kb,pss threshold:{miuiLog.thresholdKb}kb&quot;. PSS counts memory shared with other processes in proportion, and is the figure the memory
                guards read. {guardThresholdGb} GB is half of {stoppedRam} GB, so a fixed {guardThresholdGb} GB rule and a half-of-RAM rule cannot be told apart on these phones.
              </Row>
              <Row label="Memory after load">
                The 32k Qwen3 export reserves about {Math.round(qwen32kKvMb / 1000)} GB for its memory of the conversation before the first prompt, on top of its{" "}
                {gb(qwen32k.fileMb)} GB file. Right after load the Pixel held {gb(finished.rss)} GB, about the two together; the{" "}
                {word(stopped.length)} phones that were stopped held {span(stopped.map((r) => Number(gb(r.rss))))} GB. Why they held less than the reservation was not
                measured.
              </Row>
            </Rows>
          </div>
        </Figure>

        <Figure
          id="numbers"
          title="The rerun tables"
          lede={
            <>
              The rerun cells and controls. The full matrix, with the original runs and the fixed-prompt speed probe, is on the{" "}
              <Go href="/experiments/window/#numbers" className={link}>
                window page
              </Go>
              .
            </>
          }
        >
          <div className="space-y-4">
            <More
              title="LFM2.5-2.6B under two reply caps"
              summary="8 cells, GSM8K and IFEval. Passed out of 30 at the 640-token cap and at the 2048-token rerun, and how the 60 rerun replies ended."
              open
            >
              <Table
                label="The 2.6B under two reply caps"
                min="44rem"
                head={["Phone and window", "GSM8K at 640", "GSM8K at 2048", "IFEval at 640", "IFEval at 2048", "Finished", "Cut by window", "Cut by cap"]}
                right={[1, 2, 3, 4, 5, 6, 7]}
                rows={byPhone(rerunsCaps).map((r) => {
                  const c = rerunsCuts.find((x) => x.phone === r.phone && x.window === r.window)!;
                  return [
                    `${name(r.phone)}, ${r.window}`,
                    r.gsm8k_640,
                    r.gsm8k_2048,
                    r.ifeval_640,
                    r.ifeval_2048,
                    c.finished,
                    <span key="edge" className={c.edge ? warn : ""}>
                      {c.edge}
                    </span>,
                    c.cap,
                  ];
                })}
              />
            </More>
            <More title="Same file, run twice" summary="5 controls. Replies byte-identical between the two runs, and each set's grade in the first and the second run.">
              <Table
                label="Same file, run twice"
                min="44rem"
                head={["File and phone", "Raw identical", "Text identical", "Calls identical", "GSM8K", "IFEval", "BFCL"]}
                right={[1, 2, 3, 4, 5, 6]}
                rows={rerunsControls.map((r) => [
                  `${r.model} ${r.window}, ${name(r.phone)}`,
                  `${r.raw}/${r.n}`,
                  `${r.content}/${r.n}`,
                  `${r.calls}/${r.nbfcl}`,
                  `${r.first.gsm8k} then ${r.second.gsm8k}`,
                  `${r.first.ifeval} then ${r.second.ifeval}`,
                  `${r.first.bfcl} then ${r.second.bfcl}`,
                ])}
              />
            </More>
            <More title="Timing of every rerun cell" summary="TTFT, TPOT, throughput and memory, against the earlier run of the same cell">
              <div>
                <Note>
                  Medians over the prompts each run completed. Prefill ms is the time the engine took to read the whole prompt: its part of the time to first token (TTFT), not
                  the user&apos;s whole wait. ms per token is the time to write each reply token (TPOT). tok/s is tokens a second. RSS is the memory the process held after load
                  and at the end of the run.
                </Note>
                <Table
                  label="Timing of every rerun cell"
                  min="56rem"
                  head={["Cell", "Run", "Prefill ms", "ms per token", "Prefill tok/s", "Decode tok/s", "RSS after load MB", "RSS at end MB"]}
                  right={[2, 3, 4, 5, 6, 7]}
                  rows={rerunsTiming.flatMap((r) =>
                    [r.a, r.b].map((t, i) => [i ? "" : `${r.label} ${r.window}, ${name(r.phone)}`, t.name, t.ttft, t.tpot, t.pre, t.dec, t.rss, t.rss_end]),
                  )}
                />
              </div>
            </More>
            <More title="Qwen3-1.7B 32k on four phones" summary="The kill evidence">
              <Table
                label="Qwen3-1.7B 32k on four phones"
                min="48rem"
                head={["Phone", "Device", "RAM", "Resident after load", "Prompts completed", "What the log says"]}
                right={[2, 3, 4]}
                rows={byPhone(rerunsKills.map((r) => ({ ...r, window: "32k" }))).map((r) => [
                  name(r.phone),
                  r.device,
                  `${r.ram} GB`,
                  `${r.rss} MB`,
                  <span key="p" className={r.prompts < 90 ? warn : ""}>
                    {r.prompts} of 90
                  </span>,
                  r.guard
                    ? r.fromNote
                      ? `${r.guard}, by the window study's note; this log is not in the results`
                      : `${r.guard}, ${guardThresholdGb} GB threshold, ${r.usedGb!.toFixed(2)} GB used${r.logPrompts ? ` (the rerun with a log: ${r.logPrompts} prompts)` : ""}`
                    : `no guard; finished all ${r.prompts}`,
                ])}
              />
            </More>
          </div>
        </Figure>
      </Section>

      <Section id="method" title="How we ran it">
        <Rows>
          <Row label="Grading">
            The window study&apos;s 90 prompts and graders: GSM8K graded by the last number in the reply; IFEval by the benchmark&apos;s own checkers; BFCL by one call to the
            right function with the right arguments. Thinking off (the model is not given room to reason before answering), replies capped at 640 tokens and BFCL&apos;s at
            384. The graders read only
            what follows the thinking block, so a reply whose thinking the cap cut off has no answer and fails. The 2.6B rerun raised
            only the cap, to 2048, on its 60 GSM8K and IFEval prompts; the repeats used all 90 at the original caps.
          </Row>
          <Row label="Why the 2.6B needed a rerun">
            Its chat template opens a thinking block before every answer, even with thinking off. At the 640-token cap, on the Dimensity at 2k, {rerunsCut640.gsm8k} of{" "}
            {rerunsCut640.n} GSM8K and {rerunsCut640.ifeval} of {rerunsCut640.n} IFEval replies hit the cap, {rerunsCut640.openThink} of those{" "}
            {rerunsCut640.gsm8k + rerunsCut640.ifeval} before the thinking block closed, so those grades measured the cap as much as the answers. The original rows stay in the window study as their own
            condition.
          </Row>
          <Row label="Runtime and files">
            ExecuTorch 1.4.0 and its 8da4w export recipe: weights stored in 4 bits in groups of 32, activations and embeddings in 8 bits, and a 32-bit KV cache, the
            model&apos;s memory of the conversation. Every file loaded at its own exported window.
          </Row>
          <Row label="Cost">
            One day. The cloud reruns took 22 launches on Test Lab; the POCO&apos;s four runs took {pocoTime}.
          </Row>
          <Row label="Where the numbers come from">
            Grades, repeats and memory come from the window study&apos;s tables. The cut reasons and the reply-length histogram come from the graded reports, which record prompt
            and reply length per prompt: a reply is cut by the window when prompt plus reply reached 2,047 tokens at 2k, and cut by the cap when the reply alone reached 2,047.
            The guards&apos; figures are from their own log lines; both are in kilobytes. Phone RAM is the manufacturer&apos;s figure. Launch times and counts are from the run logs.
          </Row>
        </Rows>
        <More title="How long each run took" summary="Wall clock per run. Generation time alone for the 2.6B at 2048: 130 to 213 minutes per phone.">
          <div>
            <Note>
              Each Test Lab launch ran one set and was continued where its 38-minute limit cut it. 2 of the 22 were refused when the plan&apos;s quota of 50 phone tests a day ran
              out at 13:19; the runs resumed at 15:05.
            </Note>
            <Table label="Wall clock per run" min="19rem" head={["Run", "Where", "Wall clock"]} right={[2]} rows={wallClock.map((r) => [r[0], r[1], r[2]])} />
          </div>
        </More>
      </Section>

      <Section id="limits" title="Limits">
        <Rows>
          <Row label="Still capped">
            The 2048 grades are floors, IFEval&apos;s most of all; how far a longer cap would lift them was not measured.
          </Row>
          <Row label="One repeat each">
            Each control ran twice, so the spread of up to {repeatSwing} of 30 between runs comes from five pairs, not a measured distribution. The 30-prompt sets carry no
            confidence intervals.
          </Row>
          <Row label="One kill each">
            The two Galaxy phones were stopped once each and the POCO twice, the second time with a log, so how often a 32k run survives on a {stoppedRam} GB phone is
            not known.
          </Row>
          <Row label="What was not rerun">
            The cloud phones&apos; timings, which differed by up to threefold between two launches of the same Tensor G5 cell, perhaps from heat. A repeat would vary as much;
            comparing their speed needs a test paired turn by turn on those phones.
          </Row>
        </Rows>
      </Section>
    </Post>
  );
}
