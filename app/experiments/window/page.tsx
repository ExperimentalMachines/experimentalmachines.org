import Go from "@/components/home/Go";
import { link } from "@/components/home/ui";
import WindowFigures from "@/components/openweights/WindowFigures";
import { Scroll, SwipeHint, th, thNum } from "@/components/openweights/pd-parts";
import Post, { Figure, Findings, More, Note, P, postMetadata, Row, Rows, Section } from "@/components/research/Post";
import {
  parseIdentity,
  qwenKvKbPerToken,
  windowCells,
  windowConditions,
  windowControl,
  windowCut640,
  windowIdent,
  windowLinks,
  windowProbe,
  windowPromptTokens,
  windowRatio,
  type WindowCell,
} from "@/lib/openweights-window";

const href = "/experiments/window/";

export const metadata = postMetadata(
  href,
  "ExecuTorch fixes a model's context window when the model is exported. The same weights exported at 2k to 32k, on the same prompts and four phone chips: whether that choice changes anything but memory.",
);

// A little tighter than the shared cells, so the 13-column tables fit a desktop column without panning.
const td = "py-2 pr-3 text-right";
const tdL = "py-2 pr-3 text-left";
const thC = th.replace("pr-4", "pr-3");
const thNumC = thNum.replace("pr-4", "pr-3");
const WARN = "text-[#b4452b]";

const win = (s: string) => parseInt(s);
const complete = (c: WindowCell) => !c.gsm8k.startsWith("INCOMPLETE");
const isRepeat = (c: WindowCell) => c.phone.endsWith(" repeat");
const winsOf = (cells: WindowCell[]) => [...new Set(cells.map((c) => win(c.window)))].sort((a, b) => a - b);
const passed = (s: string) => {
  const m = /^(\d+)\/\d+$/.exec(s);
  return m ? +m[1] : null;
};
const gb = (mb: number) => (mb / 1000).toFixed(1);
const pct = (x: number) => (x * 100).toFixed(1);

// ---------- the numbers the findings quote, computed from the matrix ----------
const SETS = ["gsm8k", "ifeval", "bfcl"] as const;
// At the 640-token cap the 2.6B was cut off before answering on most maths and instruction prompts, so those
// two grades measure the cap, not the window (the post keeps those rows only for BFCL, memory and speed).
const setsOf = (model: string) => (model === "LFM2.5-2.6B-8da4w" ? (["bfcl"] as const) : SETS);
const gap = (a: WindowCell, b: WindowCell, model: string) =>
  setsOf(model).map((k) => {
    const x = passed(a[k]);
    const y = passed(b[k]);
    return x === null || y === null ? 0 : Math.abs(x - y);
  });
// The largest grade gap between a model's smallest and largest window on one phone.
const windowGap = Math.max(
  ...windowConditions.flatMap(({ model }) => {
    const cells = windowCells.filter((c) => c.model === model && !isRepeat(c) && complete(c));
    return [...new Set(cells.map((c) => c.phone))].flatMap((p) => {
      const mine = cells.filter((c) => c.phone === p).sort((a, b) => win(a.window) - win(b.window));
      return mine.length < 2 ? [] : gap(mine[0], mine[mine.length - 1], model);
    });
  }),
);
// The largest grade gap between two runs of the same file on the same phone.
const repeatGap = Math.max(
  ...windowCells.filter(isRepeat).flatMap((r) => {
    const first = windowCells.find((c) => c.model === r.model && c.window === r.window && c.phone === r.phone.replace(" repeat", ""));
    return first ? gap(first, r, r.model) : [];
  }),
);
// Paired speed: how far LFM2.5's windows strayed from their smallest, and Qwen3's 32k from its 2k (medians).
const lfmSpread = Math.max(...windowRatio.filter((r) => r.file.startsWith("LFM2.5")).flatMap((r) => [r.prefill, r.decode].map((s) => Math.abs(1 - parseFloat(s)))));
const qwenRatio = windowRatio.find((r) => r.file === "Qwen3-1.7B-8da4w-32k")!;
// Qwen3 1.7B at 32k right after load: the 16 GB Pixel (Tensor G5) against the three 12 GB phones.
const qwen32 = windowCells.filter((c) => c.model === "Qwen3-1.7B-8da4w" && c.window === "32k" && !isRepeat(c));
const pixel = parseInt(qwen32.find((c) => c.phone === "Tensor G5")!.rss_load, 10);
const twelve = qwen32.filter((c) => c.phone !== "Tensor G5").map((c) => parseInt(c.rss_load, 10));
const stoppedAfter = qwen32.filter((c) => !complete(c)).map((c) => +/after (\d+)\//.exec(c.gsm8k)![1]);
// The 2.6B rerun at a 2048-token cap on the Dimensity 9500s: 2k against 32k.
const capRun = (w: string) => windowCells.find((c) => c.model === "LFM2.5-2.6B-8da4w (cap 2048)" && c.phone === "D9500s" && c.window === w)!;
const tight = capRun("2k");
const roomy = capRun("32k");
const capGap = Math.max(...(["gsm8k", "ifeval"] as const).map((k) => Math.abs(passed(tight[k])! - passed(roomy[k])!)));
// Two runs of one file: how many raw token streams matched, across the repeats.
const repeatRaw = windowControl.map((c) => parseIdentity(c.identity)!.raw[0]);
// A score out of 30 at a 50% pass rate: the half-width of its 95% interval, in prompts.
const halfWidth = Math.round(1.96 * Math.sqrt(30 * 0.5 * 0.5));
// And of the gap between two such scores.
const diffHalfWidth = Math.round(1.96 * Math.sqrt(2 * 30 * 0.5 * 0.5));

const verdicts = [
  {
    headline: "Answers: no consistent effect",
    line: `Between each model's smallest and largest window on one phone, grades moved by up to ${windowGap} of 30, up on some phones and down on others; two runs of one file moved by up to ${repeatGap}. Prompts were short: the longest was ${windowPromptTokens.longest} tokens.`,
  },
  {
    headline: "Speed: close, except Qwen3 at 32k",
    line: `Timing the same prompt turn by turn on the Dimensity 9500s, LFM2.5's windows ran within ${pct(lfmSpread)}% of each other. Qwen3 at 32k read the prompt ${pct(1 - parseFloat(qwenRatio.prefill))}% slower and wrote the reply ${pct(1 - parseFloat(qwenRatio.decode))}% slower than at 2k.`,
  },
  {
    headline: "Memory: the one real cost",
    line: `Qwen3 1.7B at 32k held ${gb(pixel)} GB right after loading on the 16 GB Pixel. On the three 12 GB phones it read ${gb(Math.min(...twelve))} to ${gb(Math.max(...twelve))} GB, and their memory guards stopped it after ${Math.min(...stoppedAfter)} to ${Math.max(...stoppedAfter)} prompts.`,
  },
  {
    headline: "2k is tight for a model that reasons first",
    line: `With a 2048-token reply cap on the Dimensity 9500s, ${passed(tight.capped)} of LFM2.5 2.6B's 60 maths and instruction replies hit the edge of the 2k window, against ${passed(roomy.capped)} that hit the cap at 32k. It still graded within ${capGap} of its 32k scores.`,
  },
  {
    headline: "Test the two ends first",
    line: "Work out each window's memory first, run the smallest and largest window per model and phone, and add the middle ones only where those two differ or fail.",
  },
];

// Minutes the model spent generating, per condition and phone.
const minutes = [
  ["LFM2.5 1.2B", 63, 12, 43, 35],
  ["2.6B, 640 cap", 129, 75, 128, 117],
  ["2.6B, 2048 cap", 146, 130, 213, 195],
  ["Qwen3 1.7B", 33, 19, 57, 25],
] as const;

// One identity count as "12/90", or "-" where no prompt of that kind was compared (no BFCL in the rerun).
const share = (n: number[]) => (n[1] ? `${n[0]}/${n[1]}` : "-");

function IdentityTable({ label, rows }: { label: string; rows: { name: string; identity: string }[] }) {
  return (
    <Scroll label={label}>
      <table className="w-full border-collapse whitespace-nowrap text-sm tabular-nums">
        <thead>
          <tr>
            <th className="pb-3 pr-3 text-left text-xs font-normal text-ink-soft">Phone, window</th>
            {["Raw tokens", "Tool calls", "Shown text"].map((h) => (
              <th key={h} className="whitespace-normal pb-3 pr-3 text-right align-bottom text-xs font-normal text-ink-soft">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const p = parseIdentity(r.identity)!;
            return (
              <tr key={r.name} className="border-t border-rule">
                <td className="py-2 pr-3 text-left">{r.name}</td>
                <td className="py-2 pr-3 text-right">{share(p.raw)}</td>
                <td className={`py-2 pr-3 text-right ${p.calls[1] ? "" : "text-ink-soft"}`}>{share(p.calls)}</td>
                <td className="py-2 pr-3 text-right">{share(p.content)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Scroll>
  );
}

function ConditionTables({ model, label, open }: { model: string; label: string; open: boolean }) {
  const cells = windowCells.filter((c) => c.model === model);
  const wins = winsOf(cells);
  const largest = wins[wins.length - 1];
  const others = wins.slice(0, -1);
  const ctrl = windowControl.filter((r) => r.model === model);
  const id = windowIdent.filter((r) => r.model === model);
  const pairs = id.flatMap((r) => r.values.map((v, j) => ({ name: `${r.phone}, ${others[j]}k`, identity: v })).filter((x) => x.identity !== "-"));
  return (
    <More title={label} summary={`${cells.length} cells, ${model}`} open={open} model={model}>
      <div>
        <SwipeHint />
        <Scroll label={`${label} cells`}>
          <table className="w-full min-w-[64rem] border-collapse whitespace-nowrap text-sm tabular-nums">
            <thead>
              <tr>
                <th className={`${thC} sticky left-0 bg-white`}>Phone and window</th>
                <th className={thC}>File</th>
                {["GSM8K", "IFEval", "BFCL", "Capped", "Prefill ms", "ms/token", "Prefill tok/s", "Decode tok/s", "Ran at", "RSS after load MB", "RSS at end MB"].map((h) => (
                  <th key={h} className={thNumC}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {cells.map((c, i) => {
                const first = i === 0 || cells[i - 1].window !== c.window;
                const lead = (
                  <>
                    <td className={`${tdL} sticky left-0 bg-white`}>
                      {c.phone}, {c.window}
                    </td>
                    <td className={tdL}>{c.file}</td>
                  </>
                );
                return (
                  <tr key={`${c.phone} ${c.window}`} className={`border-rule ${first ? "border-t-2" : "border-t"}`}>
                    {lead}
                    {complete(c) ? (
                      <>
                        <td className={td}>{c.gsm8k}</td>
                        <td className={td}>{c.ifeval}</td>
                        <td className={td}>{c.bfcl}</td>
                        <td className={td}>{c.capped}</td>
                        <td className={td}>{c.prefill_ms}</td>
                        <td className={td}>{c.ms_tok}</td>
                        <td className={td}>{c.prefill_tps}</td>
                        <td className={td}>{c.decode_tps}</td>
                        <td className={td}>{c.ran_at}</td>
                        <td className={`${td} ${c.rss_load === "-" ? "text-ink-soft" : ""}`}>{c.rss_load === "-" ? "not logged" : c.rss_load}</td>
                        <td className={td}>{c.rss_end}</td>
                      </>
                    ) : (
                      <>
                        <td colSpan={8} className={`${tdL} ${WARN}`}>
                          {c.gsm8k}
                        </td>
                        <td className={td}>{c.ran_at}</td>
                        <td className={td}>{c.rss_load}</td>
                        <td className={`${td} text-ink-soft`}>{c.rss_end}</td>
                      </>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Scroll>
      </div>
      {ctrl.length > 0 && (
        <div>
          <Note>Two runs of one file: replies byte-identical.</Note>
          <IdentityTable label={`${label} run-to-run control`} rows={ctrl.map((c) => ({ name: `${c.phone}, ${c.window}`, identity: c.identity }))} />
        </div>
      )}
      {pairs.length > 0 && (
        <div>
          <Note>
            Replies identical to the {largest}k export: raw tokens and shown text over the prompts both runs completed, tool calls over the BFCL prompts among them.
          </Note>
          <IdentityTable label={`${label} identical replies`} rows={pairs} />
        </div>
      )}
    </More>
  );
}

export default function Window() {
  return (
    <Post
      href={href}
      related={["/experiments/reruns/", "/experiments/latency/", "/experiments/prefill-decode/"]}
      sources={[
        { label: "The note", href: windowLinks.note },
        { label: "The tables", href: windowLinks.tables },
        { label: "Raw and graded reports", href: windowLinks.results },
        { label: "Qwen3-1.7B exports on Hugging Face", href: windowLinks.qwen },
        { label: "Source on GitHub", href: "https://github.com/ExperimentalMachines/openweights" },
      ]}
      sourcesNote="The LFM2.5-1.2B and LFM2.5-2.6B exports were also published on Hugging Face, each window a file."
    >
      <Section id="setup" title="What was compared">
        <Rows>
          <Row label="The window">
            A model compiled for ExecuTorch, Meta&apos;s runtime for phones, fixes its context window when it is exported, from 2k to 32k tokens here. A token is a small piece of text.
          </Row>
          <Row label="What it costs">
            When the file loads, the model reserves room for its record of the conversation, the KV cache, across the whole window. LFM2.5 keeps that record in only 6 or 8
            of its layers, 25 to 33 KB a token; Qwen3 1.7B keeps it in all 28, {qwenKvKbPerToken} KB a token (
            <Go href="/experiments/kv-cache/" className={link}>
              more on the KV cache
            </Go>
            ).
          </Row>
          <Row label="The phones">
            A POCO X8 Pro Max with a Dimensity 9500s chip, held in hand, and three cloud phones rented on Google&apos;s Firebase Test Lab: a Galaxy S25 Ultra (Snapdragon 8 Elite), a Galaxy
            S24+ (Exynos 2400) and a Pixel 10 Pro XL (Tensor G5). The Pixel has 16 GB of memory, the others 12. The Galaxy phones and the POCO run their maker&apos;s memory guard, which ends an app that holds too much; the Pixel runs none.
            The charts name each phone by its chip.
          </Row>
          <Row label="The tests">
            30 prompts from each of three public tests: GSM8K maths, IFEval instruction following, and BFCL function calling, where the reply must call the right function with
            the right arguments. The model always takes its likeliest next token, and each reply stops at a cap of 640 tokens, or 384 for BFCL.
          </Row>
          <Row label="Two runs of one file">
            Some files were run twice on the same phone with nothing changed, and most replies still came back different. A difference between windows
            means something only if it is larger than the difference between those two runs.
          </Row>
          <Row label="LFM2.5 2.6B">
            It reasons before it answers, even with reasoning switched off, so at the 640-token cap most of its maths and instruction replies were cut off. Those two tests were
            rerun at a 2048-token cap, and the charts below show both.
          </Row>
        </Rows>
      </Section>

      <Section id="findings" title="What we found">
        <Findings items={verdicts} />
      </Section>

      <Section id="results" title="The results">
        <Figure id="figures" title="Every chart, one condition at a time" lede="Pick a model or condition; every chart follows.">
          <WindowFigures />
        </Figure>

        <Figure id="notes" title="Qwen3 at 32k on the 12 GB phones">
          <P>
            Samsung&apos;s and Xiaomi&apos;s logs both name a 6 GB limit for their memory guards (the{" "}
            <Go href="/experiments/reruns/" className={link}>
              reruns
            </Go>{" "}
            quote them). Those cells are marked incomplete and carry no grade or timing.
          </P>
        </Figure>

        <Figure
          id="numbers"
          title="Every number"
          lede={
            <>
              The full matrix, as rendered from the graded reports by <code className="text-[0.9em]">window_report.py</code>. Capped counts replies that stopped at the reply
              cap or at the edge of the window. Prefill ms is the engine&apos;s part of the time to first token, not the user&apos;s whole wait. ms/token is the time to write each reply token; replies differ per cell, so it is not a paired comparison.
              tok/s is tokens a second. Ran at is the window the file was loaded with. RSS, the resident set size, is the memory the process held right after load and at the end
              of the run.
            </>
          }
        >
          <div className="grid gap-4">
            {windowConditions.map((c, i) => (
              <ConditionTables key={c.model} model={c.model} label={c.label} open={i === 0} />
            ))}
            <More title="Fixed-prompt speed probe" summary="Dimensity 9500s, 12 files, 929-token prompt, 160-token cap, three turns per load, two interleaved passes">
              <SwipeHint />
              <Scroll label="Speed probe">
                <table className="w-full min-w-[56rem] border-collapse whitespace-nowrap text-sm tabular-nums">
                  <thead>
                    <tr>
                      <th className={th}>File</th>
                      <th className={thNum}>Turns</th>
                      <th className={th}>Prefill tok/s (median, min to max)</th>
                      <th className={th}>Decode tok/s (median, min to max)</th>
                      <th className={thNum}>Prefill ms, 929 tokens</th>
                      <th className={thNum}>Resident after load MB</th>
                    </tr>
                  </thead>
                  <tbody>
                    {windowProbe.map((p) => (
                      <tr key={p.file} className="border-t border-rule">
                        <td className={tdL}>{p.file}</td>
                        <td className={td}>{p.turns}</td>
                        <td className={tdL}>{p.prefill}</td>
                        <td className={tdL}>{p.decode}</td>
                        <td className={td}>{p.prefill_ms}</td>
                        <td className={td}>{p.rss}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Scroll>
              <Scroll label="Speed probe against the smallest window">
                <table className="w-full min-w-[56rem] border-collapse whitespace-nowrap text-sm tabular-nums">
                  <thead>
                    <tr>
                      <th className={th}>File</th>
                      <th className={th}>Prefill vs smallest window (median ratio, min to max)</th>
                      <th className={th}>Decode vs smallest window</th>
                      <th className={thNum}>Paired turns</th>
                    </tr>
                  </thead>
                  <tbody>
                    {windowRatio.map((p) => (
                      <tr key={p.file} className="border-t border-rule">
                        <td className={tdL}>{p.file}</td>
                        <td className={tdL}>{p.prefill}</td>
                        <td className={tdL}>{p.decode}</td>
                        <td className={td}>{p.turns}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Scroll>
            </More>
          </div>
        </Figure>
      </Section>

      <Section id="method" title="How we ran it">
        <Rows>
          <Row label="Why">
            To decide whether a full sweep of five windows, five models and four chips (about 50 device hours) was worth running.
          </Row>
          <Row label="The size of it">The same weights exported once per window. 3 models, 4 phones, 23.7 hours of generation.</Row>
          <Row label="Grading">
            90 prompts per cell, one model at one window on one phone: 30 GSM8K (the last number in the reply must equal the reference), 30 IFEval (every instruction must be
            met, checked by the benchmark&apos;s own code), 30 BFCL (exactly one call to the right function with the right arguments). Thinking was off, but LFM2.5-2.6B&apos;s
            chat template opens a thinking block before every answer.
          </Row>
          <Row label="Two runs of one file">
            Raw token streams matched on {Math.min(...repeatRaw)} to {Math.max(...repeatRaw)} of 90, with the same prompts and settings both times. The ExecuTorch runtime was not
            deterministic run to run on these phones, for a reason not yet found.
          </Row>
          <Row label="A missing start marker">
            The OpenWeights app never gave these compiled models the marker that opens a text (the BOS token); the ExecuTorch 1.4.0 runtime adds it only when asked. Without it
            LFM2.5-2.6B scored 0 of 30 on maths on every phone, so its results here come from a build that adds the marker. LFM2.5-1.2B coped without it and ran as the app then
            shipped.
          </Row>
          <Row label="The 2.6B under two reply caps">
            At the suite&apos;s 640-token cap, {windowCut640.maths} of 30 maths and {windowCut640.instructions} of 30 instruction replies were cut (Dimensity 9500s, 2k),{" "}
            {windowCut640.stillReasoning} of those {windowCut640.maths + windowCut640.instructions} before the thinking block closed. Those rows are kept for
            its BFCL calls, which reached their own 384-token cap at most once in 30, and for memory and speed. Rerun at a 2048-token cap, maths and instructions only, it scored
            23 to 28 and 18 to 21 of 30 on every phone and window.
          </Row>
          <Row label="A sleeping phone">
            With its screen off, the POCO slowed test runs two to five times, unevenly, so the runner now wakes it and keeps it awake.
          </Row>
          <Row label="Review">
            OpenAI&apos;s Codex reviewed the method before and after the data. What it asked for is here: same-file repeats, a speed test paired turn by turn, memory after load,
            a second model family, and incomplete runs shown as such.
          </Row>
        </Rows>
        <More title="What was run, cell by cell" summary="Windows and repeats per model, the export recipe, and how long each took">
          <Rows>
            <Row label="LFM2.5-1.2B">Five windows on the Dimensity 9500s, 16k and 32k twice; 4k and 32k on the cloud phones, 4k twice on the Exynos.</Row>
            <Row label="LFM2.5-2.6B">
              2k and 32k on the Dimensity, 2k twice; 4k and 32k on the cloud phones; then GSM8K and IFEval again at a 2048 cap on every one of those cells.
            </Row>
            <Row label="Qwen3-1.7B">2k and 32k everywhere, 2k twice on the Dimensity, 32k twice on the Dimensity to catch the kill.</Row>
            <Row label="Exports">
              Every file loaded at its own exported window. Exports use ExecuTorch 1.4.0&apos;s recipes, the 8da4w in the file names: 8-bit dynamic activations, 4-bit weights in
              groups of 32, 8-bit embeddings, fp32 KV cache, prefill chunk 2048.
            </Row>
          </Rows>
          <Figure
            title="How long it ran"
            lede="Minutes the model spent generating, summed over every run in that cell. Loading, cooling and Test Lab queueing came on top. Run on 2026-09-07."
          >
            <Scroll label="Minutes per cell">
              <table className="w-full border-collapse whitespace-nowrap text-sm tabular-nums">
                <thead>
                  <tr>
                    <th className="pb-3 pr-3 text-left text-xs font-normal text-ink-soft">Model</th>
                    {["D9500s", "8 Elite", "G5", "Exynos"].map((h) => (
                      <th key={h} className="pb-3 pr-3 text-right text-xs font-normal text-ink-soft">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {minutes.map(([m, ...n]) => (
                    <tr key={m} className="border-t border-rule">
                      <td className="py-2 pr-3 text-left">{m}</td>
                      {n.map((x, j) => (
                        <td key={j} className="py-2 pr-3 text-right">
                          {x}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </Scroll>
          </Figure>
        </More>
      </Section>

      <Section id="limits" title="Limits">
        <Rows>
          <Row label="Not matched conditions">
            The Dimensity 9500s ran in hand, cooled below 42 C before each probe load. The 8 Elite, Tensor G5 and Exynos 2400 ran racked on Firebase Test Lab, where they slow themselves within about 40 seconds to keep cool, and had no paired probe: their timings are medians over different replies and do not support a
            speed claim either way.
          </Row>
          <Row label="Short prompts">
            The median prompt was {windowPromptTokens.median} tokens, and no prompt and reply together passed{" "}
            {windowPromptTokens.longestWithReply.toLocaleString("en-US")} tokens. No test came near filling a 16k or 32k window, so whether long inputs fare the same at every
            window was not tested.
          </Row>
          <Row label="Thirty prompts a set">
            A score out of 30 is uncertain by about {halfWidth} prompts either way, and the gap between two such scores by about {diffHalfWidth} (95% intervals at a 50% pass
            rate), so differences between windows like the up to {windowGap} here cannot be told from chance.
          </Row>
          <Row label="Follow-up">
            The{" "}
            <Go href="/experiments/reruns/" className={link}>
              reruns
            </Go>{" "}
            checked every cell of this matrix the same day.
          </Row>
        </Rows>
      </Section>
    </Post>
  );
}
