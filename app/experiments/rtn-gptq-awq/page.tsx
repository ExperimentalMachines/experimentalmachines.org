import Go from "@/components/home/Go";
import { link } from "@/components/home/ui";
import Post, { Figure, Findings, More, postMetadata, Row, Rows, Section, Table } from "@/components/research/Post";
import { Closeness, MethodCards, ModelBars, TeacherForcing } from "@/components/research/QuantFigures";
import { FILES, kl, minutes, models, pct, quantLinks, signedPct, signed, solveTimes, type Arm, sizes, change, type Change, type File, type ModelView } from "@/lib/quant";

const href = "/experiments/rtn-gptq-awq/";

export const metadata = postMetadata(href);

// Every figure's rows, in this order: plain rounding, the three GPTQ files together, then AWQ and AWQ + GPTQ.
const ORDER: File[] = ["rtn", "gptq", "gptq_kv", "published", "awq", "awq_gptq"];
const SHORT: Record<File, string> = { rtn: "RTN", gptq: "GPTQ", gptq_kv: "GPTQ again", published: "Published", awq: "AWQ", awq_gptq: "AWQ + GPTQ" };
const qwen = models.find((m) => m.key === "qwen3-1.7b")!;
const ci = (c?: Change) => (c ? `${signedPct(c[0])} (${signedPct(c[1])} to ${signedPct(c[2])})` : "–");
// The overlap's change against GPTQ is not a share of GPTQ's value: awq_site.py builds genLcs as the mean difference
// in F1 (a - b) with a bootstrap interval, so it reads as a difference on overlap's own 0-to-1 scale.
const p2 = (x: number) => signed(Math.round(x * 100) / 100 || 0, 2);
const pts = (c?: Change) => (c ? `${p2(c[0])} (${p2(c[1])} to ${p2(c[2])})` : "–");
const ppl = (x: number) => x.toFixed(x < 100 ? 1 : 0);
const and = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}` : (xs[0] ?? ""));
const span = (xs: number[]) => (Math.min(...xs) === Math.max(...xs) ? `${Math.min(...xs)}` : `${Math.min(...xs)} to ${Math.max(...xs)}`);
const first = (m: ModelView) => m.name.split(" ")[0];

// The findings, computed: each sentence reads the models that have the numbers it needs.
const llama = models.find((m) => m.key === "llama32-1b")!;
const names = (ms: ModelView[]) => and(ms.map((m) => m.name));
const all = (ms: ModelView[]) => ms.length === models.length;
const onModels = (ms: ModelView[]) => (all(ms) ? `all ${ms.length} models` : names(ms));
const awqBooks = models.flatMap((m) => (change(m, "awq", "books") ? [change(m, "awq", "books")!] : []));
// Every GPTQ file of a model: this round's solve (and Qwen3's thinking-on one), the second file, the published one.
const gptqFiles = (m: ModelView) => [m.arm("gptq"), m.arm("gptq_kv"), m.arm("published"), m.thinkingOn()].flatMap((a) => (a ? [a] : []));
// Every file of a model, Qwen3's thinking-on GPTQ included.
const fileArms = (m: ModelView) => [...ORDER.flatMap((f) => (m.arm(f) ? [m.arm(f)!] : [])), ...(m.thinkingOn() ? [m.thinkingOn()!] : [])];

// Long text: models where AWQ read the books closest to the original of every file, and the spread of every file's
// divergence there (the explainer's yardstick).
const awqBest = models.filter((m) => {
  const a = m.arm("awq");
  const k = a?.booksAll?.kl;
  const rest = fileArms(m).flatMap((x) => (x !== a && x.booksAll ? [x.booksAll.kl] : []));
  return k !== undefined && rest.length > 0 && k < Math.min(...rest);
});
const bookKls = models.flatMap((m) => fileArms(m).flatMap((a) => (a.booksAll ? [a.booksAll.kl] : [])));
const awqBooksClear = models.filter((m) => (change(m, "awq", "books")?.[2] ?? 0) < 0);
// Models where AWQ read the books closer to the original than every GPTQ file.
const awqBeatsAll = models.filter((m) => {
  const a = m.arm("awq")?.booksAll?.kl;
  const g = gptqFiles(m).flatMap((x) => (x.booksAll ? [x.booksAll.kl] : []));
  return a !== undefined && g.length > 0 && a < Math.min(...g);
});
// Family-wise (Bonferroni over the twelve long-text comparisons with GPTQ): the models where a file's gain still clears zero.
const fwClear = (f: File) => models.filter((m) => (m.vs(f)?.booksFw?.[2] ?? 0) < 0);
const fwNote = (f: File) => `${names(fwClear(f))}${fwClear(f).some((m) => m.key === "lfm25-1.2b") ? " (on LFM2.5 only just)" : ""}`;

// App questions: models where AWQ's first-token divergence was clearly above GPTQ's (its interval above zero), and
// models where AWQ began more answers with a different token than every GPTQ file of the model did.
const appFurther = models.filter((m) => (change(m, "awq", "app")?.[1] ?? 0) > 0);
const flipOut = models.filter((m) => {
  const a = m.arm("awq")?.app.flips;
  const g = gptqFiles(m).map((x) => x.app.flips);
  return a !== undefined && g.length > 0 && a > Math.max(...g);
});
const flipLine = (m: ModelView) => `${m.name}'s AWQ file began ${m.arm("awq")!.app.flips} of ${m.heldoutRows} answers with a different token from the original's, against ${span(gptqFiles(m).map((x) => x.app.flips))} for its GPTQ files`;
// The first round's files (2k windows, run on another machine) against this round's: first tokens that changed
// between the two, for RTN and for every other file that has a first-round twin. Qwen3's thinking-off AWQ has none.
const rebuiltOther = models.flatMap((m) => fileArms(m).flatMap((a) => (a.method !== "rtn" && a.firstRound ? [a.firstRound.topChanged] : [])));
const rebuiltRtn = models.map((m) => m.arm("rtn")?.firstRound?.topChanged ?? 0);
const noFirstRound = models.filter((m) => m.arm("awq") && !m.arm("awq")!.firstRound);

// The publish gate (ExecuPack's pipeline/gate.py, check()): 12 questions worded to make the model call the search
// tool, graded where the original is sure of its first token, and 4 plain ones (QUIET). A file fails if its mean
// probability on the original's first token falls more than MAX_SHORTFALL below the original's, if it keeps that token
// on fewer than 90% of the 12, or if it departs from the original on more than one of the plain ones the original is
// sure of. Models where AWQ, and AWQ + GPTQ, failed it, and models where every GPTQ file passed.
const MAX_SHORTFALL = 0.25;
const QUIET_N = 4;
const awqGateFail = models.filter((m) => m.arm("awq") && !m.arm("awq")!.gate.passed);
const bothGateFail = models.filter((m) => m.arm("awq_gptq") && !m.arm("awq_gptq")!.gate.passed);
const gptqGatePass = models.filter((m) => gptqFiles(m).every((a) => a.gate.passed));
const shortfall = (a: Arm) => a.gate.fp32Mean - a.gate.exportMean;
const gateN = models[0].arm("gptq")?.gate.graded ?? 12;
// Llama 3.2 1B's original opens its JSON tool call ({") on all 16 gate questions, the 4 plain ones too
// (~/execupack-awq/work/awq/llama32-1b/ref/gate.json), so every Llama result says measures_tool_calling: false
// (work/awq/8k/llama32-1b/*/result-*.json): there the gate sees only how sure a file stays of that call. The data
// module does not carry the flag, so the model is named here.
const gateBlind = models.filter((m) => m.key === "llama32-1b");
const gateLine = (m: ModelView) => {
  const g = m.arm("awq")!.gate;
  const both = bothGateFail.includes(m) ? `, and AWQ + GPTQ on ${m.arm("awq_gptq")!.gate.agreed}` : "";
  if (gateBlind.includes(m) && g.agreed === g.graded)
    return `On ${m.name}, whose gate cannot see tool calls, it kept all ${g.graded} but scored ${shortfall(m.arm("awq")!).toFixed(2)} below the original, past the ${MAX_SHORTFALL} allowed`;
  return `On ${m.name} it kept the original's first token on ${g.agreed} of the ${g.graded} gate questions${both}`;
};

// Free-running replies: models where AWQ's overlapped the original's clearly less than GPTQ's (the interval below
// zero), and left them sooner than every GPTQ file's.
const genBehind = models.filter((m) => {
  const a = m.arm("awq")?.gen;
  const g = gptqFiles(m).flatMap((x) => (x.gen ? [x.gen.prefix] : []));
  return a && g.length && a.prefix < Math.min(...g) && (m.vs("awq")?.genLcs?.[2] ?? 0) < 0;
});
const genRun = models.filter((m) => m.arm("awq")?.gen);

// AWQ then GPTQ: models where it was clearly closer than GPTQ on long text even after the Bonferroni correction, and
// not clearly further on the app's first tokens. GPTQ: models where AWQ was clearly further on the app's first
// tokens and every GPTQ file passed the publish gate.
const bothOk = models.filter((m) => (m.vs("awq_gptq")?.booksFw?.[2] ?? 0) < 0 && (change(m, "awq_gptq", "app")?.[1] ?? 1) <= 0);
const gptqShort = models.filter((m) => appFurther.includes(m) && gptqGatePass.includes(m));

// App questions: models where AWQ changed fewer first tokens than GPTQ, yet moved its chances on them further.
const fewerButFurther = appFurther.filter((m) => m.arm("awq")!.app.flips < m.arm("gptq")!.app.flips);
// Perplexity: the file whose perplexity sits nearest the original's, and the models where that file is not AWQ although
// AWQ is the closest by divergence: distance from the dashed line is only a rough guide.
const nearestPpl = (m: ModelView) => {
  const gap = (f: File) => Math.abs(m.arm(f)!.booksAll!.ppl - m.arm(f)!.booksAll!.hfPpl);
  return ORDER.filter((f) => m.arm(f)?.booksAll).reduce((best, f) => (gap(f) < gap(best) ? f : best));
};
const pplMisleads = awqBest.filter((m) => nearestPpl(m) !== "awq");
// Tool calls: with only 6 or 12 calls to keep, single files swing far.
const lfm = models.find((m) => m.key === "lfm25-1.2b")!;

const llamaRtn = llama.arm("rtn");
// AWQ's solve time against GPTQ's, per model, from the first round: "1.3 to 2.9 times".
const awqRatios = solveTimes.flatMap((t) => (t.awq && t.gptq ? [t.awq / t.gptq] : []));
const awqTimes = `${Math.min(...awqRatios).toFixed(1)} to ${Math.max(...awqRatios).toFixed(1)} times`;
const recall = models.map((m) => {
  const xs = FILES.flatMap((f) => (m.arm(f) ? [m.arm(f)!.needles] : []));
  return { m, lo: Math.min(...xs.map((x) => x.found)), hi: Math.max(...xs.map((x) => x.found)), hf: xs[0]?.hf ?? 0, of: xs[0]?.of ?? 0 };
});
const fullRecall = recall.filter((r) => r.lo === r.of);
const recallGap = Math.max(0, ...recall.map((r) => r.hf - r.lo));
const partRecall = recall.filter((r) => r.lo < r.of);

const findings = [
  {
    headline: "No method won everywhere",
    line: `On ${onModels(awqBest)} AWQ stayed closest to the original on long text, while GPTQ stayed closer on the app's short questions and passed the publish gate${all(gptqShort) ? "" : ` on ${names(gptqShort)}`}${bothOk.length ? `; AWQ + GPTQ did well on both only on ${names(bothOk)}` : ""}.`,
  },
  {
    headline: "On long text, AWQ stayed closest to the original",
    line: `Its predictions were ${sizes(awqBooks.map((c) => c[0]))} closer to the original's than GPTQ's on all ${awqBooks.length} models: a bigger gap than between two GPTQ files.`,
  },
  {
    headline: "On the app's short questions, AWQ was further from the original than GPTQ",
    line: `Its first-token divergence was clearly higher on ${onModels(appFurther)}${flipOut.length ? `, and ${flipOut.map(flipLine).join("; ")}` : ""}.`,
  },
  {
    headline: `AWQ failed the publish gate on ${awqGateFail.length} of ${models.length} models`,
    line: `${awqGateFail.map(gateLine).join(". ")}.`,
  },
  {
    headline: `Writing its own replies, AWQ fell behind GPTQ on ${genBehind.length} of ${genRun.length} models`,
    line: `On ${names(genBehind)} its replies' overlap with the original's, on a scale of 0 to 1, was ${and(genBehind.map((m) => Math.abs(m.vs("awq")!.genLcs![0]).toFixed(2)))} lower than GPTQ's${genRun.length > genBehind.length ? `; on ${names(genRun.filter((m) => !genBehind.includes(m)))} they did not clearly differ` : ""}.`,
  },
  {
    headline: "Plain rounding broke Llama's tool calls",
    line: llamaRtn ? `RTN kept ${llamaRtn.calls.kept} of the ${llamaRtn.calls.of} tool calls Llama 3.2 1B makes, and none of its own replies began like the original's.` : "",
  },
];

export default function RoundingStudy() {
  const qOn = qwen.thinkingOn();
  const qOff = qwen.arm("gptq");
  const positions = models[0].arm("gptq")?.booksAll?.positions ?? 768;
  const needles = models[0].arm("gptq")?.needles.of ?? 21;
  const replies = models[0].arm("gptq")?.gen?.replies ?? 47;
  return (
    <Post
      href={href}
      related={["/experiments/kv-cache/", "/experiments/a100-quantization/", "/experiments/window/"]}
      sources={[
        { label: "GPTQ paper", href: quantLinks.gptq },
        { label: "AWQ paper", href: quantLinks.awq },
        { label: "AutoAWQ", href: quantLinks.autoawq },
        { label: "PG-19, the books", href: quantLinks.pg19 },
        { label: "The published files", href: quantLinks.hub },
      ]}
      sourcesNote={
        <>
          Every file was built with{" "}
          <Go href="/execupack/" className={link}>
            ExecuPack
          </Go>
          &apos;s recipe. This round&apos;s files were built with ExecuTorch 1.6.0. The
          long-text measurements are the{" "}
          <Go href="/experiments/kv-cache/" className={link}>
            KV-cache study
          </Go>
          &apos;s, on the same books and positions.
        </>
      }
    >
      <Section id="methods" title="Four ways to round a model">
        <Figure
          id="ways"
          title="What each method does to the weights"
          lede="A model is layers that multiply inputs by weights and add up the results. A 4-bit file can store only a few values for each weight, so every weight gets rounded, and the answers move. In these examples a weight may only be a whole number."
          note="AWQ + GPTQ does both in turn: AWQ's scaling first, then GPTQ's rounding. We also measured two more GPTQ files: “GPTQ again”, its 4-bit values worked out and built a second time to show how much GPTQ varies by itself, and “Published”, the GPTQ file the app downloads today. Simplified: real GPTQ spreads each error over all the weights not yet rounded, by how their inputs move together."
        >
          <MethodCards />
        </Figure>
      </Section>

      <Section id="measuring" title="How we measured them">
        <Figure id="data" title="What we measured them on" lede="Every file read the same text. More under How we ran it.">
          <Rows>
            <Row label="Tokens">A model reads and writes text in tokens, each a word or a piece of one.</Row>
            <Row label="Three old books">
              <i>Dragon&apos;s Blood</i> (1909), <i>Travels in Morocco</i> (1860) and <i>Impressions of Theophrastus Such</i> (1879), from PG-19&apos;s test set, each read
              7,900 tokens deep to test long text. Each file guesses the next token at {positions} positions in them.
            </Row>
            <Row label="Hidden facts">
              Each book hides seven sentences like &ldquo;One of the special magic numbers for amber-lantern is: 8171597.&rdquo; After reading, a file is asked for each
              number, and scores when the number is in its answer: {needles} questions.
            </Row>
            <Row label="The app's questions">
              {models[0].heldoutRows} short questions from the OpenWeights phone benchmark, such as &ldquo;Which US state was admitted to the Union in 1876?&rdquo;, asked
              under the app&apos;s own prompt with its search tool on offer. Every third one, {replies} in all, also gets a full reply, compared with the original&apos;s
              by its overlap: how much the two share in the same order, from 0 to 1 for identical.
            </Row>
            <Row label="The publish gate">
              ExecuPack&apos;s check before it releases a file: {gateN + QUIET_N} more questions under the app&apos;s prompt, {gateN} worded to make the model call the search
              tool and {QUIET_N} plain ones it should answer itself. A file&apos;s score is the average probability, 0 to 1, it gives the original&apos;s first token on the{" "}
              {gateN}. It fails if that falls more than {MAX_SHORTFALL} below the original&apos;s, if it keeps the original&apos;s first token on fewer than 90% of the{" "}
              {gateN}, or if it starts differently from the original on more than one of the plain ones the original is sure of.{" "}
              {gateBlind.map((m) => `${m.name}'s original opens a tool call on all ${gateN + QUIET_N}, so on ${first(m)} the gate checks only how sure a file stays of that call.`).join(" ")}
            </Row>
            <Row label="Calibration">
              What GPTQ and AWQ learn from: 32 short prompts written in each model&apos;s own chat format, half with the app&apos;s prompt, each continued by the original
              model&apos;s own reply. None come from the tests.
            </Row>
          </Rows>
        </Figure>
        <Figure id="close" title="How we tell which file is closer to the original">
          <Closeness range={[Math.min(...bookKls).toFixed(2), Math.max(...bookKls).toFixed(2)]} />
        </Figure>
        <Figure
          id="forcing"
          title="Two ways to read a file's guesses"
          lede="Most of the numbers here are teacher-forced. The two can disagree."
        >
          <TeacherForcing
            forcedUse="long text, perplexity, the app questions' first token, and the replies' divergence"
            freeUse="the recall answers and each file's own replies"
          />
        </Figure>
      </Section>

      <Section id="findings" title="What we found">
        <Findings items={findings} />
      </Section>

      <Section id="results" title="The results">
        <Figure
          id="closeness"
          title="Each file's divergence from the original on long text"
          lede="Divergence from the original model across three books. Shorter is closer."
          note={`AWQ was closer than ${awqBeatsAll.length === models.length ? "all three GPTQ files on every model" : `all three GPTQ files on ${names(awqBeatsAll)}`}. Its 95% interval against GPTQ clears zero on ${onModels(awqBooksClear)}, and still does after correcting for twelve comparisons${all(fwClear("awq")) ? (fwClear("awq").some((m) => m.key === "lfm25-1.2b") ? " (on LFM2.5 only just)" : "") : ` on ${fwNote("awq")}`}. Qwen3 can think step by step before it answers, and the app turns that off; Qwen3's GPTQ again and Published were calibrated with thinking on. Intervals are under Every number.`}
        >
          <ModelBars
            max={Math.max(...models.flatMap((m) => ORDER.map((f) => m.arm(f)?.booksAll?.kl ?? 0)))}
            groups={models.map((m) => ({
              label: m.name,
              rows: ORDER.flatMap((f) => {
                const a = m.arm(f)?.booksAll;
                const c = f === "awq" ? change(m, "awq", "books") : undefined;
                return a ? [{ label: SHORT[f], value: a.kl, shown: kl(a.kl), on: f === "awq", pill: c ? `${sizes([c[0]])} closer than GPTQ` : undefined }] : [];
              }),
            }))}
          />
        </Figure>

        <Figure
          id="perplexity"
          title="How well each file guesses the books' next token"
          lede={`Perplexity: roughly how many tokens a file is choosing between, on average, when it guesses the next token of a book. 33 means it is as unsure as picking among 33 equally likely tokens. The dashed line is the original model.${pplMisleads.length ? ` Distance from it is only a rough guide: on ${first(pplMisleads[0])}, ${SHORT[nearestPpl(pplMisleads[0])]} sits nearest the line, yet AWQ, further from it, is closest by divergence.` : ""}`}
          note="Each model has its own scale: LFM2.5 finds these books harder to guess than the others do. A file can guess the text better than the original and still have moved away from it."
        >
          <ModelBars
            groups={models.map((m) => {
              const rows = ORDER.flatMap((f) => (m.arm(f)?.booksAll ? [{ f, a: m.arm(f)!.booksAll! }] : []));
              const original = rows[0]?.a.hfPpl ?? 0;
              return {
                label: m.name,
                max: Math.max(original, ...rows.map((r) => r.a.ppl)) * 1.05,
                reference: { value: original, label: `original ${ppl(original)}` },
                rows: rows.map(({ f, a }) => ({ label: SHORT[f], value: a.ppl, shown: ppl(a.ppl), on: f === "awq" })),
              };
            })}
          />
        </Figure>

        <Figure
          id="app"
          title="The app's questions: first tokens that changed"
          lede={`How many of ${models[0].heldoutRows} short app questions each file began to answer with a different token from the original's. Fewer is closer.`}
          note={`A first token can change with the build too: the first round's files, made for a 2k window and run on another machine, began ${span(rebuiltOther)} of the same answers with a different token from this round's for every method but RTN, and ${and(rebuiltRtn.map(String))} for RTN; ${names(noFirstRound)}'s AWQ file had no first-round twin.${fewerButFurther.map((m) => ` On ${first(m)} AWQ changed fewer first tokens than GPTQ, ${m.arm("awq")!.app.flips} against ${m.arm("gptq")!.app.flips}, but moved its chances on them further: a first-token divergence of ${m.arm("awq")!.app.kl.toFixed(2)} against ${m.arm("gptq")!.app.kl.toFixed(2)}.`).join("")}`}
        >
          <ModelBars
            max={models[0].heldoutRows}
            groups={models.map((m) => ({
              label: m.name,
              rows: ORDER.flatMap((f) => {
                const a = m.arm(f);
                return a ? [{ label: SHORT[f], value: a.app.flips, shown: `${a.app.flips}`, on: f === "awq" }] : [];
              }),
            }))}
          />
        </Figure>

        <Figure
          id="calls"
          title="Tool calls each file kept"
          lede="The bar: of the questions where the original model calls the search tool, how many each file calls too. The orange +N: calls a file makes where the original just answered."
          note={`Llama 3.2 1B's chat template tells it to answer with a function call whenever tools are offered, so its original calls on 138 of the 141 questions; LFM2.5's and Qwen3's call on only 6 and 12. With so few calls to keep, files differ a lot: on ${first(lfm)} AWQ kept ${lfm.arm("awq")!.calls.kept} of ${lfm.arm("awq")!.calls.of}; on ${first(qwen)} GPTQ kept ${qwen.arm("gptq")!.calls.kept} of ${qwen.arm("gptq")!.calls.of} and Published ${qwen.arm("published")!.calls.kept}, against AWQ's ${qwen.arm("awq")!.calls.kept}.`}
        >
          <ModelBars
            max={1}
            reserve={6.5}
            groups={models.map((m) => ({
              label: m.name,
              rows: ORDER.flatMap((f) => {
                const c = m.arm(f)?.calls;
                return c
                  ? [
                      {
                        label: SHORT[f],
                        value: c.kept / c.of,
                        shown: `${c.kept} of ${c.of}`,
                        flag: c.extra ? `+${c.extra}` : undefined,
                        on: f === "rtn" && m.key === "llama32-1b",
                      },
                    ]
                  : [];
              }),
            }))}
          />
        </Figure>

        <Figure
          id="writing"
          title="How far each file's own replies match the original's"
          lede={`Each file answers ${replies} app questions itself, up to 48 tokens: how many tokens match the original's reply before the first difference. Longer is closer.`}
          note="Overlap says the same. Every file's numbers are under Every number."
        >
          <ModelBars
            max={Math.max(...models.flatMap((m) => ORDER.map((f) => m.arm(f)?.gen?.prefix ?? 0)))}
            groups={models.map((m) => ({
              label: m.name,
              rows: ORDER.flatMap((f) => {
                const g = m.arm(f)?.gen;
                return g ? [{ label: SHORT[f], value: g.prefix, shown: g.prefix.toFixed(1), on: f === "awq" }] : [];
              }),
            }))}
          />
        </Figure>

        <Figure
          id="recall"
          title={`Every file recalled within ${["no", "one", "two", "three", "four", "five"][recallGap] ?? recallGap} ${recallGap === 1 ? "fact" : "facts"} of the original`}
          lede={`After reading the books, ${names(fullRecall.map((r) => r.m))} recalled all ${fullRecall[0]?.of ?? needles} hidden facts with every file${partRecall.length ? `, and ${partRecall.map((r) => `${r.m.name} ${r.lo} or ${r.hi} with each file against the original's ${r.hf}`).join("; ")}` : ""}. Each file's count is under Every number.`}
        >
          {null}
        </Figure>

        {qOn && qOff && qwen.arm("gptq_kv") && (
          <Figure
            id="thinking"
            title="Qwen3: calibrating with thinking off did not measurably help"
            lede="This round's GPTQ was worked out twice, with thinking off (the GPTQ file in every other figure) and with it on (shown only here). Lower is closer."
            note="Each panel has its own scale. The two thinking-on files land on either side of the thinking-off one on the app's questions, so the calibration change is no bigger than solving again."
          >
            <ModelBars
              groups={(
                [
                  ["App questions, first-token divergence", (a: Arm) => a.app.kl],
                  ["Long text, divergence", (a: Arm) => a.booksAll!.kl],
                ] as const
              ).map(([label, get]) => {
                const files = [
                  ["GPTQ, on", qOn],
                  ["GPTQ again, on", qwen.arm("gptq_kv")!],
                  ["GPTQ, off", qOff],
                ] as const;
                return {
                  label,
                  max: Math.max(...files.map(([, a]) => get(a))),
                  rows: files.map(([name, a]) => ({ label: name, value: get(a), shown: kl(get(a)), on: name === "GPTQ, off" })),
                };
              })}
            />
          </Figure>
        )}

        <Figure
          id="time"
          title={`AWQ takes ${awqTimes} as long to make`}
          lede="Minutes to work out the 4-bit values. RTN needs none."
          note="One run each; Qwen3's calibrated with thinking on."
        >
          <ModelBars
            max={Math.max(...solveTimes.flatMap((s) => [s.gptq ?? 0, s.awq ?? 0, s.awq_gptq ?? 0])) / 60}
            groups={solveTimes.map((s) => ({
              label: s.model,
              rows: (["gptq", "awq", "awq_gptq"] as const).flatMap((method) =>
                s[method] ? [{ label: SHORT[method], value: s[method]! / 60, shown: minutes(s[method]!), on: method === "awq" }] : [],
              ),
            }))}
          />
        </Figure>

        <Figure
          id="numbers"
          title="Every number"
          lede="Each table folds open. Changes are against GPTQ, with 95% intervals, as a share of GPTQ's value, except overlap, which is a difference on its 0-to-1 scale. The publish gate gives a file's score beside the original's."
        >
          <div className="grid gap-4">
            {models.map((m) => {
              const hf = m.arm("gptq")?.booksAll?.hfPpl ?? 0;
              const recalled = m.arm("gptq")?.needles;
              return (
                <More key={m.key} title={`${m.name}: long text`} summary="Three books at 1.9k and 7.9k tokens: divergence, perplexity, top token, recall">
                  <Table
                    label={`${m.name}, long text`}
                    min="62rem"
                    head={[
                      "File",
                      "KL at 1.9k",
                      "KL at 7.9k",
                      "Against GPTQ",
                      "KL median / 99th % / max",
                      `Perplexity (original ${ppl(hf)})`,
                      "Change in the true token's probability: mean, RMS, 1st / 99th %",
                      "Top token matches",
                      `Recall (original ${recalled?.hf ?? "–"} of ${recalled?.of ?? "–"})`,
                    ]}
                    right={[1, 2, 4, 5, 6, 7]}
                    rows={FILES.flatMap((f) => {
                      const a = m.arm(f);
                      if (!a?.booksAll) return [];
                      return [
                        [
                          SHORT[f],
                          a.books["1900"]?.kl.toFixed(4) ?? "–",
                          a.books["7900"]?.kl.toFixed(4) ?? "–",
                          f === "gptq" ? "–" : ci(m.vs(f)?.books),
                          `${a.booksAll.klTails.median.toFixed(3)} / ${a.booksAll.klTails.p99.toFixed(2)} / ${a.booksAll.klTails.max.toFixed(1)}`,
                          ppl(a.booksAll.ppl),
                          `${signed(a.booksAll.dp.mean)}, ${a.booksAll.dp.rms.toFixed(3)}, ${signed(a.booksAll.dp.p1, 2)} / ${signed(a.booksAll.dp.p99, 2)}`,
                          pct(a.booksAll.top1),
                          `${a.needles.found} (lost ${a.needles.lost}, gained ${a.needles.gained})`,
                        ],
                      ];
                    })}
                  />
                </More>
              );
            })}
            {models.map((m) => (
              <More key={`${m.key}-app`} title={`${m.name}: the app's questions`} summary={`${m.heldoutRows} questions' first tokens, every third reply teacher-forced, tool calls and the publish gate`}>
                <Table
                  label={`${m.name}, app questions`}
                  min="60rem"
                  head={["File", "First-token KL", "Against GPTQ", "KL median / 99th %", "First token changed", "Reply KL", "Against GPTQ", "Tool calls kept", "Publish gate: score vs original's"]}
                  right={[1, 3, 4, 5]}
                  rows={FILES.flatMap((f) => {
                    const a = m.arm(f);
                    if (!a) return [];
                    const v = m.vs(f);
                    return [
                      [
                        SHORT[f],
                        a.app.kl.toFixed(4),
                        f === "gptq" ? "–" : ci(v?.app),
                        `${a.app.klTails.median.toFixed(3)} / ${a.app.klTails.p99.toFixed(2)}`,
                        `${a.app.flips} of ${m.heldoutRows}`,
                        a.app.replyKl.toFixed(4),
                        f === "gptq" ? "–" : ci(v?.reply),
                        `${a.calls.kept} of ${a.calls.of}, +${a.calls.extra}`,
                        `${a.gate.passed ? "passes" : "fails"}: ${a.gate.exportMean.toFixed(2)} vs ${a.gate.fp32Mean.toFixed(2)}`,
                      ],
                    ];
                  })}
                />
              </More>
            ))}
            {models.map((m) => (
              <More key={`${m.key}-gen`} title={`${m.name}: its own replies`} summary={`${replies} replies each file wrote itself, against the original's`}>
                <Table
                  label={`${m.name}, own replies`}
                  min="24rem"
                  head={["File", "Tokens before the first difference", "Overlap", "Overlap against GPTQ (difference)"]}
                  right={[1, 2]}
                  rows={FILES.flatMap((f) => {
                    const g = m.arm(f)?.gen;
                    if (!g) return [];
                    return [[SHORT[f], g.prefix.toFixed(1), g.lcsF1.toFixed(3), f === "gptq" ? "–" : pts(m.vs(f)?.genLcs)]];
                  })}
                />
              </More>
            ))}
          </div>
        </Figure>
      </Section>

      <Section id="method" title="How we ran it">
        <Rows>
          <Row label="What differs">
            Every file has the same format: 4-bit weights in groups of 32 with a scale per group, 8-bit activations rounded on the fly, 8-bit embeddings, a 32-bit cache and an 8k
            window. Between this round&apos;s files, only how the 4-bit values are chosen differs. RTN rounds each weight to the nearest of the 16 levels in its group.{" "}
            <Go href={quantLinks.gptq} className={link}>
              GPTQ
            </Go>{" "}
            rounds a column at a time. Besides its scaling,{" "}
            <Go href={quantLinks.awq} className={link}>
              AWQ
            </Go>{" "}
            picks a clipping range per group. The published file is the one on Hugging Face, made by the release pipeline. It and the second GPTQ
            file were built with older ExecuTorch releases (1.4.0 to 1.5.1), so they differ from this round&apos;s files in toolchain as well as in their values.
          </Row>
          <Row label="Why AWQ may reach further here">
            AWQ&apos;s division of the inputs folds into the layer in front (a normalisation layer or the projection that feeds it). That is exact in full precision, but in these files each linear&apos;s input is also rounded
            to 8 bits on the fly, and dividing the biggest inputs shrinks the outliers that rounding struggles with, as SmoothQuant does. That is a likely reason AWQ does so well on long text in this format; we did not test it directly.
          </Row>
          <Row label="A second GPTQ file">
            The KV-cache study solved GPTQ for the same three models from the same calibration prompts (Qwen3&apos;s replies written with thinking on), separately, and built the files with ExecuTorch 1.5.1. They are
            measured here too, as &ldquo;GPTQ again&rdquo;.
          </Row>
          <Row label="Calibration">
            The same text for every method: committed prompts. Qwen3&apos;s was written with thinking off, except where marked.
          </Row>
          <Row label="Long text">
            Three public-domain books from PG-19, fed in 2,047-token chunks, scored at 128 consecutive positions ending 1.9k and 7.9k tokens in. At each position, the KL divergence from the original 32-bit model over its 64 likeliest tokens plus the rest, the
            perplexity of the true next token, and whether the file&apos;s likeliest token is the original&apos;s. Then the recall questions, answered greedily,
            taking the likeliest token each time.
          </Row>
          <Row label="Free-running replies">
            The same {replies} replies, now written by each file itself, greedily, for as many tokens as the original model&apos;s greedy reply (at most 48, where the
            teacher-forced replies stop too), and compared with it token by token: the tokens matched before the first difference, and the overlap, the F1 score of the two
            replies&apos; longest common subsequence.
          </Row>
          <Row label="Where">
            On x86 Colab machines, through ExecuTorch 1.6.0&apos;s own runtime and the same file format the app runs on a phone. We checked the measurement
            against the KV-cache study&apos;s phone: its Llama 3.2 1B file gave a divergence of 0.231 here and 0.229 on the phone at 1.9k tokens, with
            115 to 123 of every 128 likeliest tokens the same.
            The solve times are from a first round with each method alone on an 8-core Modal machine.
          </Row>
          <Row label="Statistics">
            Every change against GPTQ is paired: both files read the same positions and questions. Its 95% interval is a percentile bootstrap of 4,000 resamples, drawing
            runs of 16 neighbouring positions for long text, and whole questions or whole replies for the app. Corrected for the twelve long-text comparisons with GPTQ (Bonferroni), AWQ + GPTQ&apos;s gain
            clears zero only on{" "}
            {names(fwClear("awq_gptq"))}.
          </Row>
        </Rows>
      </Section>

      <Section id="limits" title="Limits">
        <Rows>
          <Row label="One file per method">
            In this round each method made one file per model; GPTQ has three or four (this round&apos;s, the second file, the published one, and for Qwen3 one calibrated
            each way). A first-token gap as small as a rebuild&apos;s (see the first-token figure) may describe a build rather than a method.
            {flipOut.length ? ` ${and(flipOut.map((m) => `${m.name}'s AWQ`))} is well past that.` : ""}
          </Row>
          <Row label="What we did not test">
            Graded tasks such as maths, where quantization is known to hurt most; languages other than English; and texts longer than 8k tokens. Three models of 1 to 2B.
          </Row>
          <Row label="Our AWQ">Our implementation follows AutoAWQ on this file format; it is not AutoAWQ itself.</Row>
          <Row label="Three books">
            The intervals cover the positions read, not other books.
          </Row>
          <Row label="Not on a phone">
            A phone runs the same file with different low-level kernels, which moved each book&apos;s divergence by up to 6% against x86 and the three books&apos; average by
            1 to 3%: less than the long-text differences between methods this post reports.
          </Row>
        </Rows>
      </Section>
    </Post>
  );
}
