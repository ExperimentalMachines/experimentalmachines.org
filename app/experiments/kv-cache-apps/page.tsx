import Go from "@/components/home/Go";
import { link } from "@/components/home/ui";
import { Bars, CellGrid, LoadRows, Shift } from "@/components/research/KvFigures";
import Post, { Figure, More, Note, P, postMetadata, Preamble, Row, Rows, Section, Table } from "@/components/research/Post";
import {
  appGapShort,
  appLinks,
  benchTotal,
  byModel,
  chatTotal,
  firstStudy,
  firstStudySpan,
  followUp,
  followUps,
  gb2,
  kvApps,
  minutesOf,
  MODELS,
  owSpan,
  savedMost,
  type Pair,
  question,
  qwenLong,
  qwenLonger,
  readSpan,
  recallTotal,
  savedGB,
  WINDOWS,
    writeAll,
} from "@/lib/kv-apps";
import { gb, times } from "@/lib/kv-cache";

const href = "/experiments/kv-cache-apps/";

export const metadata = postMetadata(href);

const tok = (x: number) => (Number(x.toFixed(1)) < 10 ? x.toFixed(1) : x.toFixed(0));
const range = ([a, b]: readonly [number, number], f: (x: number) => string) => `${f(a)} to ${f(b)}`;
const change = (x: number) => {
  const p = Math.round(100 * (x - 1));
  return p > 0 ? `+${p}%` : p < 0 ? `−${-p}%` : "0%";
};
const percent = (x: number) => `${Math.abs(Math.round(100 * (x - 1)))}%`;

// A change that rounds to nothing carries no sign.
const signed = (x: number, d = 2) => (Number(x.toFixed(d)) === 0 ? (0).toFixed(d) : x > 0 ? `+${x.toFixed(d)}` : `−${(-x).toFixed(d)}`);
const secs = (s: number) => (s < 10 ? s.toFixed(1) : Math.round(s).toLocaleString("en-US"));
const spread = (p: Pair) => (p.x === null ? "" : `${p.x.toFixed(2)}× (${p.low!.toFixed(2)} to ${p.high!.toFixed(2)})`);
const none = "did not finish";
const both = (a: number | null, b: number | null, f: (x: number) => string) => `${a === null ? none : f(a)} → ${b === null ? "not recorded" : f(b)}`;
const windowHead = WINDOWS.map((w) => `${w} window`);

const qwen = question("Qwen3 1.7B");
const { finished, kills } = kvApps.qwen32k;
const [firstTry, secondTry, serverTry] = kills;
const published = qwenLong.published!;
const [shared16, shared32] = [qwenLong.shared, qwenLonger.shared];

const found: { lead: string; line: string }[] = [
  { lead: "Replies are written faster.", line: `${range(writeAll, times)}, and the longer the window, the bigger the gain.` },
  { lead: "Reading the prompt gains less.", line: `From ${percent(readSpan(...WINDOWS)[0])} slower to ${percent(readSpan(...WINDOWS)[1])} faster.` },
  { lead: "Memory falls.", line: `Qwen3 needs ${savedMost.toFixed(1)} GB less at 16k. At 32k it runs only with the 8-bit cache.` },
  { lead: "Recall is level.", line: `Asked for one fact from a long list, the models got ${recallTotal.a} of ${recallTotal.of} right with 32 bits and ${recallTotal.b} with 8.` },
  { lead: "Every file is public.", line: "With the 8-bit cache, Llama 3.2 1B and LFM2.5 1.2B passed our checks. Qwen3 and Gemma 3 did not." },
];

export default function KvCacheApps() {
  return (
    <Post
      href={href}
      related={["/experiments/kv-cache/", "/experiments/window/", "/experiments/rtn-gptq-awq/"]}
      sources={[
        { label: "This page's numbers, as data", href: appLinks.data },
        { label: "Our CPU files with the 8-bit cache, these four models included", href: appLinks.files8 },
        { label: "This study's files with the 32-bit cache", href: appLinks.files32 },
        { label: "ExecuServe", href: appLinks.execuserve },
        { label: "OpenWeights", href: appLinks.openweights },
        { label: "ExecuTorch's 8-bit cache", href: appLinks.int8Cache },
      ]}
      sourcesNote="The page's numbers and the script that computes them are in this site's repository. The phone's raw records are not yet published."
    >
      <Preamble
        why={
          <>
            As a chat model works, it keeps notes on all the text so far: the KV cache. In our{" "}
            <Go href="/experiments/kv-cache/" className={link}>
              first study
            </Go>
            , storing them in 8 bits instead of 32 made writing {range(firstStudySpan, times)} faster with a nearly full 8k window. That was a test program, so we tried it in real apps.
          </>
        }
        how={
          <>
            We ran four small models on one phone, inside our two Android apps, ExecuServe and OpenWeights. Each model came as two files that differ only in the cache, for windows (the
            most text a model can work with at once) of 2k to 32k tokens, or pieces of words. Speeds are from ExecuServe with the window nearly full, memory from OpenWeights.
          </>
        }
        found={found}
      />

      <Section id="results" title="The results">
        <Figure
          id="writing"
          title="Writing speed at each window"
          lede="How many times faster each model writes its reply with the 8-bit cache, when the window is nearly full. Below each: tokens a second (tok/s), 32-bit → 8-bit."
          note={`From ExecuServe. OpenWeights agreed within ${appGapShort.toFixed(2)}× at 2k and 4k, and gained ${range(owSpan("8k", "16k", "32k"), times)} from 8k up, where the phone's temperature varied more between runs.`}
        >
          <Bars
            max={3.5}
            groups={byModel.map((m) => ({
              label: m.model,
              rows: m.cells.map((c) =>
                c.write.x === null
                  ? { label: c.window, value: 0, shown: "", missing: "Android closed the 32-bit run", detail: `8-bit: ${tok(c.write.b!)} tok/s` }
                  : { label: c.window, value: c.write.x, shown: times(c.write.x), detail: `${tok(c.write.a!)} → ${tok(c.write.b!)} tok/s` },
              ),
            }))}
          />
        </Figure>

        <Figure
          id="reading"
          title="Reading speed at each window"
          lede="Before it writes, a model reads the whole prompt. The change in that speed with the 8-bit cache and, below each, tokens a second, 32-bit → 8-bit."
          note={`From ExecuServe. Each change is the median over four prompts, so it can differ from the two speeds under it. A full 32k window is still slow to read, even with 8 bits: ${minutesOf("Gemma 3 1B", "32k").toFixed(0)} minutes for Gemma 3 and ${minutesOf("Qwen3 1.7B", "32k").toFixed(0)} for Qwen3.`}
        >
          <CellGrid
            columns={windowHead}
            rows={byModel.map((m) => ({
              label: m.model,
              cells: m.cells.map((c) =>
                c.read.x === null
                  ? { lines: ["8-bit only:", `${tok(c.read.b!)} tok/s`] }
                  : { change: change(c.read.x), tone: c.read.x >= 1.05 ? ("good" as const) : ("neutral" as const), lines: [`${tok(c.read.a!)} → ${tok(c.read.b!)}`] },
              ),
            }))}
          />
        </Figure>

        <Figure
          id="memory"
          title="Memory saved at each window"
          lede="How much less memory OpenWeights held once the 8-bit file was loaded. Below each: memory held, 32-bit → 8-bit."
          note="LFM2.5 and Gemma 3 save less because only some of their layers keep a cache for the whole window."
        >
          <Bars
            max={3}
            groups={byModel.map((m) => ({
              label: m.model,
              rows: m.cells.map((c) => {
                const { a, b } = c.ow.rss;
                return a === null
                  ? { label: c.window, value: 0, shown: "", missing: "Android closed the 32-bit run", detail: `8-bit: ${gb2(b!)} GB` }
                  : { label: c.window, value: savedGB(a, b!), shown: `−${savedGB(a, b!).toFixed(2)} GB`, detail: `${gb2(a)} → ${gb2(b!)} GB` };
              }),
            }))}
          />
        </Figure>

        <Figure
          id="qwen-32k"
          title="Every try at Qwen3 with a 32k window"
          lede="Memory held when Android closed the app or, for the runs that finished, with the model loaded."
          note="None of the closed runs reached its first reply."
        >
          <LoadRows
            unit="GB"
            max={10}
            words={["Finished", "Killed"]}
            rows={[
              { label: "32-bit cache, OpenWeights", detail: `first try, about ${firstTry.minutes} minutes in`, mib: firstTry.mib, loads: false },
              { label: "32-bit cache, OpenWeights", detail: `second try, about ${secondTry.minutes} minutes in`, mib: secondTry.mib, loads: false },
              { label: "32-bit cache, ExecuServe", detail: `about ${serverTry.minutes} minutes in`, mib: serverTry.mib, loads: false },
              { label: "8-bit cache, OpenWeights", detail: `all ${finished.openweights.prompts} prompts`, mib: finished.openweights.mib, loads: true },
              { label: "8-bit cache, ExecuServe", detail: `all ${finished.execuserve.prompts} prompts and a conversation`, mib: finished.execuserve.mib, loads: true },
            ].map(({ mib, ...r }) => ({ ...r, value: gb(mib), shown: gb(mib).toFixed(1) }))}
          />
        </Figure>

        <Figure
          id="follow-ups"
          title="First prompt against follow-up"
          lede="While the conversation is still in the cache, a follow-up question needs only its own words read. Seconds to read a follow-up with the 8-bit cache and, below, the first prompt."
          note={
            <>
              From ExecuServe. {followUps.reread} of the {followUps.of8} follow-ups are left out. Each came after a reply that was cut off at its length limit, and ExecuServe{" "}
              <Go href={appLinks.engine} className={link}>
                then reads everything again
              </Go>
              , which took {range(followUps.rereadSpan, secs)} seconds. The 32-bit cache was as quick, usually {range(followUps.span32, secs)} seconds.
            </>
          }
        >
          <CellGrid
            columns={windowHead}
            rows={MODELS.map((model) => ({
              label: model,
              cells: kvApps.chats.filter((c) => c.model === model).map((c) => ({ change: `${secs(followUp(c.b))} s`, lines: [`first: ${secs(c.b.firstS)} s`] })),
            }))}
          />
        </Figure>

        <Figure
          id="recall"
          title="Finding one ship in a full window"
          lede="Each prompt is a long shipping list with a question about one ship, six at each window. The change in right answers with the 8-bit cache and, below, the two counts, 32-bit → 8-bit."
          note={`Both apps gave these same counts. In the four-question conversations, Gemma 3 fell from ${chatTotal.gemmaA} to ${chatTotal.gemmaB} right out of ${chatTotal.gemmaOf}; the other three models went from ${chatTotal.a - chatTotal.gemmaA} to ${chatTotal.b - chatTotal.gemmaB} out of ${chatTotal.of - chatTotal.gemmaOf}.`}
        >
          <CellGrid
            columns={windowHead}
            rows={byModel.map((m) => ({
              label: m.model,
              cells: m.cells.map((c) => {
                if (c.recall.a === null) return { lines: ["8-bit only:", `${c.recall.b} right`] };
                const d = c.recall.b! - c.recall.a;
                return { change: d === 0 ? "same" : signed(d, 0), tone: "neutral" as const, lines: [`${c.recall.a} → ${c.recall.b}`] };
              }),
            }))}
          />
        </Figure>
      </Section>

      <Section id="closer" title="A closer look">
        <Figure
          id="first-study"
          title="The first study against this one"
          lede="The writing gain at a nearly full 8k window, in the first study's test program and in ExecuServe here."
          note="All four models still gain, but less. The phone, its chip, the prompts and the software all changed, so we cannot say which one did it."
        >
          <Shift
            a="First study: test program, Snapdragon"
            b="This study: ExecuServe, Dimensity"
            max={4}
            ticks={[0, 1, 2, 3, 4]}
            unit="×"
            rows={firstStudy.map((r) => ({
              label: r.model,
              a: r.a,
              b: r.b,
              change: times(r.b),
              values: `was ${times(r.a)}`,
              tone: "neutral" as const,
            }))}
          />
        </Figure>

        <Figure
          id="qwen-original"
          title="Qwen3 against the original model"
          lede={`When Qwen3 misses a ship, is it the cache, or the weights, which we round to 4 bits? On a PC, we gave the original, unrounded model and both files ${qwenLong.of} lists at a 16k window.`}
          note={`Both files lost the same amount, which points to the rounding and not the cache, though ${qwenLong.of} lists cannot quite rule out chance (p = ${qwenLong.tests.originalVsA.p.toFixed(2)} and ${qwenLong.tests.originalVsB.p.toFixed(2)}). The Qwen3 file we already publish, rounded in a separate run, found ${published}.`}
        >
          <Bars
            max={qwenLong.of}
            labelWidth="6.5rem"
            groups={[
              {
                label: "Ships found",
                detail: `of ${qwenLong.of}`,
                rows: [
                  { label: "Original model", value: qwenLong.original, shown: `${qwenLong.original}`, tone: "neutral" as const },
                  { label: "32-bit cache", value: qwenLong.a, shown: `${qwenLong.a}`, tone: "neutral" as const },
                  { label: "8-bit cache", value: qwenLong.b, shown: `${qwenLong.b}` },
                ],
              },
            ]}
          />
        </Figure>

        <Figure
          id="machines"
          title="The first study's odd score, on a second machine"
          lede={`In the first study, three 8-bit files came closer to the original model on the first token of the reply to ${qwen.of} short questions, which a rougher cache should not do. We asked again on a PC. The number is the change in KL divergence, how far apart two models' predictions are: below zero is closer.`}
          note="It did not repeat, so it is not something the 8-bit cache does by itself. Why the two machines differ, we do not know. Qwen3 broke our publishing rule on the PC, an average change of at most +0.10. Its 8-bit files are public as part of this study, with the gap stated beside them."
        >
          <CellGrid
            columns={["Snapdragon phone", "PC"]}
            rows={kvApps.questions.map((q) => ({
              label: q.model,
              cells: [q.phone, q.x86].map((s) => {
                const clear = s.low > 0 || s.high < 0;
                return {
                  change: clear ? (s.change < 0 ? "Closer" : "Further") : "No clear change",
                  tone: clear ? (s.change < 0 ? ("good" as const) : ("bad" as const)) : ("neutral" as const),
                  lines: [signed(s.change, 3)],
                };
              }),
            }))}
          />
        </Figure>
      </Section>

      <Section id="numbers" title="Every number">
        <div>
          <P>An arrow runs from the 32-bit cache to the 8-bit one.</P>
          <div className="mt-6 grid gap-4">
            <More title="Writing speed" summary="Both apps, with the smallest and largest gain among the matched prompts">
              <Table
                label="Writing speed"
                min="58rem"
                head={["Model", "Window", "ExecuServe, tok/s", "Gain (range)", "OpenWeights, tok/s", "Gain (range)"]}
                rows={kvApps.cells.map((c) => [c.model, c.window, both(c.write.a, c.write.b, (x) => x.toFixed(1)), spread(c.write), both(c.ow.write.a, c.ow.write.b, (x) => x.toFixed(1)), spread(c.ow.write)])}
              />
              <Note>ExecuServe&apos;s figures cover the four counting prompts, OpenWeights&apos; every reply of 40 tokens or more: four to ten a row.</Note>
            </More>
            <More title="Reading speed" summary="Both apps, and the seconds ExecuServe took to read one prompt">
              <Table
                label="Reading speed"
                min="66rem"
                head={["Model", "Window", "ExecuServe, tok/s", "Gain (range)", "Seconds a prompt", "OpenWeights, tok/s", "Gain (range)"]}
                rows={kvApps.cells.map((c) => [
                  c.model,
                  c.window,
                  both(c.read.a, c.read.b, (x) => x.toFixed(1)),
                  spread(c.read),
                  both(c.readS.a, c.readS.b, secs),
                  both(c.ow.read.a, c.ow.read.b, (x) => x.toFixed(1)),
                  spread(c.ow.read),
                ])}
              />
              <Note>
                ExecuServe&apos;s figures cover the four counting prompts, OpenWeights&apos; all ten. The least even starts in
                OpenWeights, for writing speeds too: at 16k, Llama&apos;s 8-bit file began hotter, at 44.1 °C against 42.6. At 32k, LFM2.5&apos;s 8-bit file began 7 °C cooler, and Llama&apos;s 32-bit file ran partly off
                the charger while the 8-bit one&apos;s starting temperature was not recorded.
              </Note>
            </More>
            <More title="Memory" summary="OpenWeights right after loading, and ExecuServe after a full prompt, in GB">
              <Table
                label="Memory"
                head={["Model", "Window", "OpenWeights, resident (RSS)", "ExecuServe, proportional (PSS)"]}
                rows={kvApps.cells.map((c) => [c.model, c.window, both(c.ow.rss.a, c.ow.rss.b, gb2), c.pss.a === null && c.pss.b === null ? "not recorded" : c.pss.a === null && c.window === "2k" ? `not recorded → ${gb2(c.pss.b!)}` : both(c.pss.a, c.pss.b, gb2)])}
              />
              <Note>Resident memory is everything the app holds; proportional memory splits what several apps share. At 2k, ExecuServe&apos;s was not recorded for Llama and Qwen3, nor for Gemma 3&apos;s 32-bit file.</Note>
            </More>
            <More title="Conversations" summary="A full first prompt and three follow-ups in ExecuServe: seconds spent reading, and answers right of four">
              <Table
                label="Conversations"
                min="56rem"
                head={["Model", "Window", "First prompt, s", "Follow-ups, 32-bit, s", "Follow-ups, 8-bit, s", "Right, 32 → 8-bit"]}
                rows={kvApps.chats.map((c) => {
                  const list = (s: { next: { s: number; reused: boolean }[] } | null) => (s ? s.next.map((n) => `${n.s < 10 ? n.s.toFixed(2) : n.s.toFixed(0)}${n.reused ? "" : " (reread)"}`).join(", ") : none);
                  return [c.model, c.window, both(c.a?.firstS ?? null, c.b.firstS, secs), list(c.a), list(c.b), `${c.a ? c.a.right : none} → ${c.b.right}`];
                })}
              />
              <Note>Qwen3&apos;s 18 seconds at 16k with the 32-bit cache was not a reread. We do not know what caused it.</Note>
            </More>
            <More title="Qwen3's recall on a PC" summary="The original model, both study files and the published file on the same prompts">
              <Table
                label="Qwen3 recall on a PC"
                head={["Window", "Prompts", "Original", "32-bit cache", "8-bit cache", "Published file"]}
                right={[1, 2, 3, 4, 5]}
                rows={kvApps.qwenRecall.map((q) => [q.window, q.of, q.original, q.a, q.b, q.published ?? "stopped after 1 prompt"])}
              />
              <Note>
                At 16k, tests that compare the files prompt by prompt (exact McNemar) give p = {qwenLong.tests.caches.p.toFixed(1)} between the two caches, {qwenLong.tests.originalVsA.p} and {qwenLong.tests.originalVsB.p}{" "}
                between the original and each of them, {qwenLong.tests.originalVsPublished!.p} between the original and the published file, and {qwenLong.tests.aVsPublished!.p} between the 32-bit file and the
                published one. The same file does not always answer alike on the two machines: on the six 16k prompts both ran, the 32-bit file found {shared16[0].phone} on the phone and{" "}
                {shared16[0].pc} on the PC, and the 8-bit file {shared16[1].phone} and {shared16[1].pc}. At 32k the 8-bit file found {shared32[0].phone} and {shared32[0].pc}.
              </Note>
            </More>
            <More title="The 141 short questions" summary="Divergence from the original at the first token of the reply, on the first study's phone and on a PC">
              <Table
                label="Short questions"
                min="52rem"
                head={["Model", "Machine", "Divergence (KL)", "Mean change (95% interval)", "Median change", "Same likeliest token as the original, of 141"]}
                rows={kvApps.questions.flatMap((q) =>
                  ([
                    ["Snapdragon phone", q.phone],
                    ["PC", q.x86],
                  ] as const).map(([machine, s]) => [
                    q.model,
                    machine,
                    `${s.a.toFixed(3)} → ${s.b.toFixed(3)}`,
                    `${signed(s.change, 3)} (${signed(s.low, 3)}, ${signed(s.high, 3)})`,
                    signed(s.median, 3),
                    `${s.keptA} → ${s.keptB}`,
                  ]),
                )}
              />
              <Note>“No clear change” in the chart means the 95% interval includes zero. On the PC, {qwen.x86.worse} of Qwen3&apos;s questions got worse by more than 0.5 and {qwen.x86.better} got better by as much. Gemma 3
                was not asked again, because it had already failed our release check. The intervals come from random resampling, so the phone&apos;s differ in the last digits from the first post&apos;s.</Note>
            </More>
            <More title="Public benchmarks" summary="Ten prompts from each of three benchmarks in OpenWeights, at a 2k window">
              <Table
                label="Public benchmarks"
                head={["Model", "GSM8K", "IFEval", "BFCL"]}
                rows={kvApps.benchmarks.map((m) => [m.model, ...(["gsm8k", "ifeval", "bfcl"] as const).map((k) => (m.a[k].of ? `${m.a[k].right} → ${m.b[k].right} of ${m.a[k].of}` : "not run"))])}
              />
              <Note>
                <Go href={appLinks.gsm8k} className={link}>
                  GSM8K
                </Go>{" "}
                is school math,{" "}
                <Go href={appLinks.ifeval} className={link}>
                  IFEval
                </Go>{" "}
                following instructions, and{" "}
                <Go href={appLinks.bfcl} className={link}>
                  BFCL
                </Go>{" "}
                calling tools, which OpenWeights does not offer for Gemma 3. In all, {benchTotal.a} of {benchTotal.of} right with the 32-bit cache and {benchTotal.b} with the 8-bit one.
              </Note>
            </More>
            <More title="Two checks on the setup" summary="Writing speed in ExecuServe: our 32-bit files against the published ones, and the private copy against the released app">
              <Table
                label="Published files"
                head={["Model, 2k window", "Published file, tok/s", "Study file, tok/s", "Study against published (range)"]}
                right={[1, 2]}
                rows={kvApps.control.map((c) => [c.model, c.a!.toFixed(1), c.b!.toFixed(1), spread(c)])}
              />
              <Table
                label="Raised limit"
                head={["Gemma 3 1B, 32k window", "Released app, tok/s", "Private copy, tok/s"]}
                right={[1, 2]}
                rows={kvApps.raised.map((r) => [`${r.cache} cache`, r.released!.toFixed(1), r.raised!.toFixed(1)])}
              />
              <Note>Gemma 3 has no standard CPU release to compare with. The second table is one prompt for each cache.</Note>
            </More>
          </div>
        </div>
      </Section>

      <Section id="method" title="How we ran it">
        <Rows>
          <Row label="The cache">
            The model goes back over all of its notes for each token it writes. In 8 bits they take about a quarter of the space, so there is less to go over, but the numbers are rougher.
            The first post{" "}
            <Go href="/experiments/kv-cache/#cache" className={link}>
              explains it in three pictures
            </Go>
            .
          </Row>
          <Row label="The files">
            Llama 3.2 1B, LFM2.5 1.2B, Qwen3 1.7B and Gemma 3 1B. Our export tool,{" "}
            <Go href="/execupack/" className={link}>
              ExecuPack
            </Go>
            , rounded their weights (the numbers that hold what a model has learned) to 4 bits and built them with ExecuTorch 1.5.1.
          </Row>
          <Row label="The phone">A POCO X8 Pro Max, with MediaTek&apos;s Dimensity 9500s chip and 12 GB of memory. The models ran on its CPU.</Row>
          <Row label="The apps">
            <Go href="/execuserve/" className={link}>
              ExecuServe
            </Go>{" "}
            0.1.2 lets other programs use a model on the phone.{" "}
            <Go href="/openweights/" className={link}>
              OpenWeights
            </Go>{" "}
            is a chat app; we ran a debug build through its own test code. Both use ExecuTorch 1.6.0.
          </Row>
          <Row label="Qwen3 at 32k">
            ExecuServe 0.1.2 refused both files, because its memory limit counted every cache as 32-bit. We raised the limit in a private copy.{" "}
            <Go href={appLinks.loadCheck} className={link}>
              Version 0.1.4
            </Go>{" "}
            counts an 8-bit cache at its own size, but we have not repeated the runs on it.
          </Row>
          <Row label="The prompts">
            Made-up shipping lists that nearly fill the window, with lines like &ldquo;Item 1: vessel V7968 arrived at berth 20 carrying cargo code 405.&rdquo; At each window, four ask the model to
            count upward, for speed, and six ask for one ship&apos;s berth, for recall. No two start alike, and the model always picks its likeliest token.
          </Row>
          <Row label="Speeds">
            Each gain is the median of the four counting prompts&apos; own gains. Writing leaves out the first token, whose time includes reading the prompt.
          </Row>
          <Row label="Heat">
            Before each ExecuServe prompt we waited up to ten minutes for the phone to cool to 41 °C, or 43 °C at 16k and 32k, and the two files took turns going first. In OpenWeights, from 4k
            up, the 32-bit file ran all its prompts first. Prompts that Android slowed well beyond the others were run again.
          </Row>
          <Row label="Recall">The ships sit 10%, 50% and 90% of the way down the list. Only the reply&apos;s first line counts, and it must give the right berth and nothing else.</Row>
          <Row label="Conversations">
            One for each file in ExecuServe: a list that nearly fills the window and a question about one ship, then three follow-ups about others. Replies stopped at 96 tokens, then 24.
          </Row>
          <Row label="Before we publish">
            We check that a CPU file makes almost all the same choices as its original model on{" "}
            <Go href="/execupack/#checks" className={link}>
              a few short prompts
            </Go>
            . Gemma 3 fails this with either cache, so its files are public only as part of this study.
          </Row>
        </Rows>
      </Section>

      <Section id="limits" title="Limits">
        <Rows>
          <Row label="One phone">One phone and one chip, on the CPU only.</Row>
          <Row label="Small samples">Four timed prompts and six recall questions for each file can show a large change, not rule out a small one.</Row>
          <Row label="One kind of text">Every long prompt is a list. Summaries, code or real long chats may behave differently.</Row>
          <Row label="Distance from the original">
            KL divergence was measured on the 2k files only. The first study&apos;s one clear worsening, Llama 3.2 1B 32.5k tokens into a book, was not measured again.
          </Row>
          <Row label="Android changed">2k to 8k ran on Android 16, 16k and 32k on Android 17 and from a slightly warmer start. Both files at a window always ran on the same version.</Row>
          <Row label="A warm, busy phone">Long prompts heat a phone and slow it down. At 16k and 32k, a few pairs also started about 2 °C apart, and another app was often on screen, about equally for both caches.</Row>
        </Rows>
      </Section>
    </Post>
  );
}
