import Go from "@/components/home/Go";
import { grouped } from "@/components/openweights/pd-parts";
import { Aligned, PairBars, Stack, TimeLines } from "@/components/research/Compare";
import Post, { Figure, Findings, More, Note, postMetadata, Row, Rows, Section, Table } from "@/components/research/Post";
import { PhoneSpecs, SchedTrace, ThreadChoice, ThreadLife } from "@/components/research/ThreadFigures";
import {
  benchmarkHeat,
  earlyTry,
  forcedTrip,
  heldPause,
  longSession,
  realHeat,
  realLateHold,
  realLength,
  schedTraces,
  sessionHeat,
  shortPause,
  threadMatrix,
  threadPlacement,
} from "@/lib/decode-stall-data";
import { pdFix, pdLinks, pdPhone, pdSpecs, pdStall, pdTrigger } from "@/lib/prefill-decode";

const href = "/experiments/decode-stall/";

export const metadata = postMetadata(
  href,
  "On a Snapdragon 8 Elite Gen 5 the hard throttle takes six of eight cores out of use, and llama.cpp with more threads than the two left nearly stops writing the reply. A profile of the cause, the guard OpenWeights now carries, a llama.cpp change that did not work both ways, chat sessions against the throttle, and the throttle forced by heat.",
);

// r49 on phone A: the app's engine at each thread count, decode medians normally and with six cores out of use.
const tm = (n: number) => threadMatrix.find((r) => r.threads === n)!;
const at = (n: number) => ({ threads: n, normal: tm(n).decode.normal!, paused: tm(n).decode.paused! });
const app = at(pdStall.app.normal);
const two = at(2);
const kept = (r: { normal: number; paused: number }) => (100 * r.paused) / r.normal;
const share = (x: number) => (x < 10 ? `${x.toFixed(1)}%` : `${Math.round(x)}%`);
const rate = (x: number) => (x < 0.1 ? x.toFixed(3) : x.toFixed(2));
const g = pdFix.guard;
const y = pdFix.yield;
const mid = (r: number[]) => (r[0] + r[1]) / 2;
const slower = (a: number[], b: number[]) => Math.round(100 * (1 - mid(a) / mid(b)));
const later = (a: number[], b: number[]) => Math.round(100 * (mid(a) / mid(b) - 1));
const hottest = Math.max(longSession.peak, ...sessionHeat.map((s) => s.peak));
const ft = forcedTrip;
const coolRange = `${Math.min(...ft.cool.map((c) => c.decode))} to ${Math.max(...ft.cool.map((c) => c.decode))}`;
const secs = (ms: number) => (ms / 1000).toFixed(1);
const heldFall = heldPause.with.guard[0];
const shortFall = shortPause.with.guard.find((e) => e.event === "fell back")!;
const shortBack = shortPause.with.guard.find((e) => e.event === "back")!;
const unguarded = heldPause.without.points.at(-1)![1];
const twoOfSix = Math.round((100 * mid(y.normal2)) / mid(y.normal6));
const range = (r: number[], d = 1) => `${r[0].toFixed(d)} to ${r[1].toFixed(d)}`;
const pf = pdFix.profile;
const tr = schedTraces;
// One row of the thread-count figure: a job's median normally and with cores out of use, and the share kept.
type Pair = { normal: number | null; paused: number | null };
// The app writes with 4 threads but reads prompts with as many as the performance cores, so only the decode
// figure marks its usual count.
const matrixRow = (t: number, x: Pair, show: (v: number) => string, usual?: number) => ({
  label: t === usual ? `${t} threads, the app's usual` : `${t} thread${t > 1 ? "s" : ""}`,
  on: t === 2,
  cells: [
    x.normal === null ? null : { value: x.normal, shown: `${x.normal.toFixed(1)} tok/s` },
    x.paused === null ? null : { value: x.paused, shown: `${show(x.paused)} tok/s` },
    x.normal === null || x.paused === null ? null : { value: (100 * x.paused) / x.normal, shown: share((100 * x.paused) / x.normal) },
  ],
});
const leftOut = threadMatrix.reduce((n, r) => n + r.left.length, 0);
const pct = (x: number) => Math.round(x * 100);
// The paused trace's cores, each with the threads that ran on it and their shares of it.
const pausedCores = [0, 1].map((cpu) => ({ cpu, shares: tr.paused.shares.filter((s) => s.cpus.length === 1 && s.cpus[0] === cpu).map((s) => s.share) }));
// A range of shares as whole percents, one figure when both ends round the same.
const pctSpan = (xs: number[]) => (pct(Math.min(...xs)) === pct(Math.max(...xs)) ? `about ${pct(xs[0])}%` : `${pct(Math.min(...xs))}% to ${pct(Math.max(...xs))}%`);
const coreLine = (c: { cpu: number; shares: number[] }) => `${c.shares.length} on core ${c.cpu} at ${pctSpan(c.shares)} of it each`;
const parkedCores = pdSpecs[0].parked!;
// The guard's early try (r50, r50b on an SM8550): each run's return to 4 threads after the cores came back, and
// the tries made in pauses that stayed. Early-try runs first, then the schedule-only ones, each fastest first.
const returns = earlyTry.filter((r) => r.arm === "W" && r.backS !== null).sort((a, b) => Number(b.early) - Number(a.early) || a.backS! - b.backS!);
const heldEarly = earlyTry.filter((r) => r.arm === "M" && r.early);
const heldTimer = earlyTry.filter((r) => r.arm === "M" && !r.early);
const span = (xs: number[]) => (Math.min(...xs) === Math.max(...xs) ? `${Math.min(...xs)}` : `${Math.min(...xs)} to ${Math.max(...xs)}`);
const quiet = earlyTry.find((r) => r.arm === "N")!;
// The early try's returns, and the schedule's, as the finding states them: every run, fastest to slowest.
const earlyBack = returns.filter((r) => r.early).map((r) => r.backS!);
const timerBack = returns.filter((r) => !r.early).map((r) => r.backS!);
// How many times longer one token took at 6 threads with six cores parked.
const slowdown6 = Math.round(at(6).normal / at(6).paused);
// How many times faster 2 threads wrote than the app's 4 with six cores parked, on phone A.
const twoOverFour = Math.round(two.paused / app.paused);
// r52 on phone F: each thread count on the 1,751-token prompt with up to 400 tokens of reply. Writing is one or two
// pairs per count (a run with the cores taken out of use against one without, between the same token counts);
// reading is the whole prompt, every run.
const medOf = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const real = realLength.map((r) => ({
  threads: r.threads,
  writeNormal: medOf(r.decode.map((d) => d.normal)),
  writePaused: medOf(r.decode.map((d) => d.paused)),
  writeKept: r.decode.map((d) => (100 * d.paused) / d.normal).sort((a, b) => a - b),
  readNormal: medOf(r.promptS.normal),
  readPaused: medOf(r.promptS.paused),
  pairs: r.decode,
  r,
}));
const rl = (n: number) => real.find((r) => r.threads === n)!;
const keptShown = (xs: number[]) => xs.map(share).join(", ");
const late = realLateHold[0];
const lastTokens = realLength.filter((r) => r.threads >= 3).flatMap((r) => r.lastGenerated);
// What 2 threads kept of their writing speed with six cores out, on the short prompt (phone A) and the long (phone F).
const twoKept = [kept(two), ...rl(2).writeKept];
// 2 threads against 4 with every core in use, on phone A's 19-token prompt (medians of three) and phone D's 1,751-token
// prompt. Positive means 2 threads were faster. Phone F's pairs are left out: its 2- and 4-thread pairs cover different
// stretches of the reply (tokens 18 to 400 against 23 to 105), so they do not compare like for like.
const twoVsFourA = Math.round(100 * (two.normal / app.normal - 1));
const twoVsFourD = -slower(g.noPause2, g.noPause4);
const twoVsFour = [twoVsFourA, twoVsFourD];
const signed = (x: number) => (x >= 0 ? `${x}% faster` : `${-x}% slower`);
// The forced throttle: when each run's last progress line came, and how much longer the guarded run's cores stayed out.
const offEnd = ft.off.points.at(-1)!;
const onEnd = ft.on.points.at(-1)!;
// How many threads the app picks, from its heat policy and its stall guard. Under Every number.
const rules = [
  { when: "Before each reply", write: `${pdStall.app.normal}, half the cores`, read: "6 on the Snapdragon, 8 on the POCO" },
  { when: "Android says warm", write: `${pdStall.app.light}`, read: `${pdStall.app.normal}` },
  { when: "Android says hot", write: `${pdStall.app.severe}`, read: `${pdStall.app.severe}` },
  { when: "Android says very hot", write: "does not start the reply", read: "does not read the prompt" },
  { when: "A reply stalls", write: "2, trying the usual count after 30 s or more", read: "2 until a try works" },
];
export default function DecodeStall() {
  return (
    <Post
      href={href}
      sources={[
        { label: "The report", href: pdLinks.stallReport },
        { label: "The guard's source", href: pdLinks.guard },
        { label: "Raw results, Snapdragon", href: pdLinks.results },
        { label: "Raw results, MediaTek", href: pdLinks.pocoResults },
        { label: "OpenWeights", href: "/openweights/" },
      ]}
      sourcesNote="Every figure here is in the OpenWeights report. The time charts are generated from its raw logs at a pinned commit."
    >
      <Section id="threads" title="Cores, threads and the hard throttle">
        <Figure
          id="choice"
          title="The app picks how many threads; the phone decides which cores run"
          lede={`OpenWeights is an Android app that runs a language model on the phone itself, with llama.cpp as its engine. The model reads the prompt first (prefill), then writes the reply one token, a small piece of text, at a time (decode); writing one token is one step. A core is one of the CPU's eight processors, and a thread is a worker the engine runs on a core. On the Snapdragon in this study, when the board reaches ${pdTrigger.onC} °C, the phone stops running work on six of its eight cores until it cools: the hard throttle. For most tests we took the same six cores out of use by hand, with the switches the phone itself uses.`}
          note="Speeds from the app's own engine on Snapdragon phone A, Qwen3 4B, a 19-token prompt, with six cores taken out of use by hand. How many threads the app picks, and when, is under Every number."
        >
          <ThreadChoice
            panels={[
              {
                title: "Writing, normally",
                caption: `${pdStall.app.normal} threads, each on a core of its own: ${app.normal.toFixed(1)} tokens a second.`,
                off: [],
                threads: [{ core: 2 }, { core: 3 }, { core: 6 }, { core: 7 }],
              },
              {
                title: "Writing, hard throttle, the usual 4",
                caption: `Only cores 0 and 1 run work, so two threads wait at a time: the reply crawls at ${rate(at(4).paused)} tokens a second.`,
                off: parkedCores,
                threads: [{ core: 0 }, { core: 1 }, { core: 0, waiting: true }, { core: 1, waiting: true }],
              },
              {
                title: "Writing, hard throttle, the guard's 2",
                caption: `Two threads, two cores, each has one again: ${rate(two.paused)} tokens a second.`,
                off: parkedCores,
                threads: [{ core: 0 }, { core: 1 }],
              },
            ]}
            notes={[
              [
                "Why the app watches each step's time.",
                "On the Snapdragon we checked, Android's list of usable cores still showed all eight while six were out of use, so the app cannot count the cores left.",
              ],
              [
                "Why threads are not tied to cores.",
                "Linux allows it, but OpenWeights lets Android place its threads on any core the app may use. Tying threads to cores would not stop four of them sharing the two cores left.",
              ],
            ]}
          />
        </Figure>

        <Figure
          id="checkpoint"
          title="A finished thread keeps its core while the others wait for one"
          lede="A token is hundreds of small operations, whether written or read; between them, every thread waits at a checkpoint for the rest."
        >
          <ThreadLife
            steps={[
              {
                when: "When the model loads",
                gist: "The app makes its threads once",
                picture: "made",
                detail: "Normally one set, kept and reused: as many as the larger of its two counts, for reading the prompt and writing the reply.",
              },
              {
                when: "For each token",
                gist: "Hundreds of small operations, one after another",
                picture: "ops",
                detail: `Llama 3.2 3B, a smaller model than the Qwen3 4B used here, plans ${pdStall.graphNodes} operations for one token; some are skipped or combined when it runs. Reading a chunk of the prompt works the same way.`,
              },
              {
                when: "For each operation",
                gist: "Each thread does its slice, then waits at a checkpoint",
                picture: "checkpoint",
                detail: "Most operations are split one slice per thread, and the threads meet at a checkpoint between them. When every thread is done, all start the next.",
              },
              {
                when: "Between tokens",
                gist: "With no work, they check, then sleep",
                picture: "sleep",
                detail:
                  "In llama.cpp's code, a thread with no new work checks for a short while, then sleeps. A new thread count only picks how many of the set work.",
              },
            ]}
            footnote={`Shared fairly, two cores do the same work whether two threads or four take turns on them. Yet with six cores out of use, ${app.threads} threads wrote about ${twoOverFour} times slower than 2. The fix this post tests, the guard, times every step: when two steps in a row stall, it drops to 2 threads.`}
          />
        </Figure>
      </Section>

      <Section id="findings" title="What we found">
        <Findings
          items={[
            {
              headline: "When six cores go out of use, writing nearly stops past two threads",
              line: `With six of the eight cores taken out of use by hand, the app's usual ${app.threads} threads kept ${share(kept(app))} of their writing speed on a short prompt and ${rl(app.threads).writeKept.map(share).join(" and ")} on a realistic one (${grouped(1751)} tokens); 2 threads kept ${Math.round(Math.min(...twoKept))}% to ${Math.round(Math.max(...twoKept))}%.`,
            },
            {
              headline: "Waiting threads hold the cores the working ones need",
              line: `With two cores left, threads waiting at each checkpoint kept checking instead of sleeping, so threads with work waited for a core. Changing llama.cpp so a waiting thread gives up its core after 10,000 checks got writing back to ${range(y.paused10k)} tokens a second.`,
            },
            {
              headline: "The app's engine now drops to 2 threads when steps stall",
              line: `When heat took six cores out of use on its own, the run with this guard wrote ${ft.on.afterFallback} tokens a second after dropping to 2 threads, the run without it ${ft.off.inPause}, against ${coolRange} when cool. One run each, from separate heats.`,
            },
            {
              headline: "On another chip, it went back to 4 threads within about a second",
              line: `On a Snapdragon 8 Gen 2, paused by hand, retrying 4 threads once 2-thread steps sped up brought the guard back in ${Math.min(...earlyBack).toFixed(1)} to ${Math.max(...earlyBack).toFixed(1)} s in ${earlyBack.length} runs, against ${Math.round(Math.min(...timerBack))} to ${Math.round(Math.max(...timerBack))} s on its 30 s schedule alone.`,
            },
            {
              headline: "No chat session was seen to reach the hard throttle",
              line: `With 30 s between turns, a session peaked at ${sessionHeat[0].peak} °C. With no break, three sessions back to back came within ${(pdTrigger.onC - hottest).toFixed(1)} °C of the ${pdTrigger.onC} °C trip over ${Math.round(longSession.minutes)} minutes. One run of each, on rack phones.`,
            },
            {
              headline: "Four threads with the guard, not two all the time",
              line: `With all cores in use, 2 threads wrote from ${signed(Math.max(...twoVsFour))} to ${signed(Math.min(...twoVsFour))} than 4 on the Snapdragon across two tests, but the first token came ${later(g.firstToken2S, g.firstToken4S)}% later; on a MediaTek phone, ${slower(pdFix.poco.two, pdFix.poco.four)}% slower. Two runs each for the first token and MediaTek.`,
            },
          ]}
        />
      </Section>

      <Section id="results" title="The results">
        <Figure
          id="phones"
          title="The phones, and which cores the hard throttle takes out of use"
          lede="The Snapdragon phones and the MediaTek phone, as read from the phones themselves."
          note="Core types and top clocks come from each phone's CPU registers and clock limits. A Snapdragon 8 Gen 2 (SM8550) was used only for the early-return test further down; this study's data does not hold its specifications, so it is not drawn here."
        >
          <PhoneSpecs phones={[{ ...pdSpecs[0], used: "Phones A to F: every Snapdragon 8 Elite Gen 5 run in this post" }, ...pdSpecs.slice(1)]} />
        </Figure>

        <Figure
          id="threads-short"
          title="On a 19-token prompt, every thread past the two cores left costs nearly all the speed, writing and reading"
          lede="How fast the app's own engine writes the reply and reads the prompt, normally and with six cores taken out of use by hand, for each number of threads."
          note={`Snapdragon phone A, Qwen3 4B, a 19-token prompt and up to 32 tokens of reply, both jobs at the same thread count, the guard off. Medians of three runs in each state, run in a shuffled order, each after a cooling gate. A run its 300 s watchdog stopped counts up to its last progress line; with cores out of use a run counts only if, in every sample taken once a second, the switches read on and each busy thread was last seen on core 0 or 1.${leftOut ? ` ${leftOut} paused run${leftOut > 1 ? "s" : ""} where that did not hold ${leftOut > 1 ? "are" : "is"} left out.` : ""} The two speed columns share a scale. The app's heat policy was not in the loop.`}
        >
          <div className="space-y-4">
            <p className="text-sm font-medium">Writing the reply (decode)</p>
            <Aligned
              label="Threads"
              head={["Normally", "Only 2 cores left", "Speed kept"]}
              missing="not measured"
              scales={[0, 0, 1]}
              rows={threadMatrix.map((r) => matrixRow(r.threads, r.decode, rate, app.threads))}
            />
            <p className="pt-2 text-sm font-medium">Reading the prompt (prefill)</p>
            <Aligned
              label="Threads"
              head={["Normally", "Only 2 cores left", "Speed kept"]}
              missing="not measured"
              scales={[0, 0, 1]}
              rows={threadMatrix.map((r) => matrixRow(r.threads, r.prefill, (x) => (x < 10 ? x.toFixed(2) : x.toFixed(1))))}
            />
          </div>
        </Figure>

        <Figure
          id="length"
          title="In a pause set by hand at a realistic length, writing stalled past two threads; reading slowed less"
          lede={`The same test on a ${grouped(1751)}-token prompt with up to 400 tokens of reply, about a typical reply in the conversations this study replayed: how fast the app's own engine writes, and how long it takes to read the whole prompt, normally and with six cores taken out of use by hand.`}
          note={`Snapdragon phone F, Qwen3 4B, the guard off, each run after a cooling gate. Writing: ${real.reduce((n, r) => n + r.pairs.length, 0)} pairs, two at 1 to 3 threads and one at 4, 6 and 8, each a run with the cores taken out of use just after the reply began against one without, between the same token counts; where two pairs were run, both speeds are their midpoint and Speed kept gives both, its bar at their midpoint. At 3 threads and more the paused runs stopped at 300 s, having last reported ${Math.min(...lastTokens)} to ${Math.max(...lastTokens)} tokens, including those written before the pause, so their speed is over an early part of the reply. Reading: the whole prompt, ${Math.min(...real.map((r) => r.r.promptS.normal.length))} to ${Math.max(...real.map((r) => r.r.promptS.normal.length))} runs normally and ${Math.min(...real.map((r) => r.r.promptS.paused.length))} or ${Math.max(...real.map((r) => r.r.promptS.paused.length))} with the cores out of use from the start, medians. The runs with no pause warmed the board to ${realHeat.normal.xoMax[0]} to ${realHeat.normal.xoMax[1]} °C and had a CPU limit lowered by Android in ${100 - realHeat.normal.atMax[1]}% to ${100 - realHeat.normal.atMax[0]}% of their samples; the paused prompt runs stayed at ${realHeat.paused.xoMax[1]} °C or below with both limits at their maximum in every sample, so reading compares runs in different heat. A paused run counts only if its samples, about one a second, cover the pause with no gap over 5 s, all read the switches on and all show each busy thread last on core 0 or 1. One run where samples showed two threads on cores 6 and 7 until about ${late.untilS} s after the switches read on is left out of writing.`}
        >
          <div className="space-y-4">
            <p className="text-sm font-medium">Writing the reply (decode)</p>
            <Aligned
              label="Threads"
              head={["Normally", "Only 2 cores left", "Speed kept"]}
              scales={[0, 0, 1]}
              rows={real.map((r) => ({
                label: r.threads === app.threads ? `${r.threads} threads, the app's usual` : `${r.threads} thread${r.threads > 1 ? "s" : ""}`,
                on: r.threads === 2,
                cells: [
                  { value: r.writeNormal, shown: `${r.writeNormal.toFixed(1)} tok/s` },
                  { value: r.writePaused, shown: `${rate(r.writePaused)} tok/s` },
                  { value: medOf(r.writeKept), shown: keptShown(r.writeKept) },
                ],
              }))}
            />
            <p className="pt-2 text-sm font-medium">Reading the whole prompt (prefill), with the time it took</p>
            <Aligned
              label="Threads"
              head={["Normally", "Only 2 cores left", "Speed kept"]}
              scales={[0, 0, 1]}
              rows={real.map((r) => ({
                label: `${r.threads} thread${r.threads > 1 ? "s" : ""}`,
                on: r.threads === 2,
                cells: [
                  { value: 1751 / r.readNormal, shown: `${(1751 / r.readNormal).toFixed(1)} tok/s, ${Math.round(r.readNormal)} s` },
                  { value: 1751 / r.readPaused, shown: `${(1751 / r.readPaused).toFixed(1)} tok/s, ${Math.round(r.readPaused)} s` },
                  { value: (100 * r.readNormal) / r.readPaused, shown: share((100 * r.readNormal) / r.readPaused) },
                ],
              }))}
            />
          </div>
        </Figure>

        <Figure
          id="placement"
          title="With six cores out of use, six threads share the two left"
          lede={`Which thread each core ran, recorded by the phone's kernel over ${tr.paused.windowMs} ms of the app's own engine writing a reply with 6 threads, normally and with six cores taken out of use by hand. At 6 threads a token took about ${slowdown6} times as long.`}
          note={`Snapdragon phone A, Qwen3 4B. The phone's kernel logs every time a core switches from one thread to another (its sched_switch events); we recorded 2 s of writing in each state, about 45 tokens normally. The lanes start ${grouped(tr.paused.fromMs)} ms in, every stretch at its true width, and the shares are over the whole 2 s. Grey is any other task: here mostly the lab's screen streaming, the graphics driver and USB. Each log entry says whether the thread taken off its core was still ready to run or had gone to sleep. In both recordings no engine thread ever went to sleep or had to be woken (${tr.paused.left.gaveUp + tr.normal.left.gaveUp} and ${tr.paused.woken + tr.normal.woken} times). A thread that handed its core over on purpose would also look ready to run, so the log cannot tell that apart.`}
        >
          <SchedTrace
            panels={[
              {
                title: "Normally",
                caption: `Each thread ran ${pctSpan(tr.normal.shares.map((x) => x.share))} of the 2 s, a full core's worth; ${tr.normal.shares.filter((x) => x.cpus.length === 1).length} stayed on one core and ${tr.normal.shares.filter((x) => x.cpus.length > 1).length} moved between cores now and then.`,
                parked: [],
                ...tr.normal,
              },
              {
                title: "Six cores out of use",
                caption: `All six on cores 0 and 1: ${coreLine(pausedCores[0])}, ${coreLine(pausedCores[1])}. In 2 s an engine thread was switched out ${grouped(tr.paused.left.taken)} times, against ${grouped(tr.normal.left.taken)} normally.`,
                parked: parkedCores,
                ...tr.paused,
              },
            ]}
          />
        </Figure>

        <Figure
          id="cause"
          title="In a profile, most of the CPU time with two cores left went to the function that holds the wait"
          lede="Where a 6-thread decode spent its CPU time, normally and with six cores taken out of use by hand."
          note={`Sampled 1,000 times a second on Snapdragon test phone E, with llama.cpp's benchmark tool: ${pf.normalCores} cores busy on average normally and ${pf.pausedCores} with six out of use. The function is ggml_graph_compute_thread, which llama.cpp's checkpoint wait (ggml_barrier) is compiled into. The samples were kept by function, so how its time splits between the wait and its other work is not known.`}
        >
          <Stack
            parts={["The function holding the wait", "Matrix and attention kernels"]}
            colors={["#d9480f", "#2b44e6"]}
            unsplit="Everything else"
            rows={[
              {
                label: "Normal",
                shares: [pf.normalWait, pf.normalKernels],
                unsplit: Math.round((100 - pf.normalWait - pf.normalKernels) * 10) / 10,
              },
              {
                label: "Six cores out of use",
                shares: [pf.pausedWait, pf.pausedKernels],
                unsplit: Math.round((100 - pf.pausedWait - pf.pausedKernels) * 10) / 10,
              },
            ]}
          />
        </Figure>

        <Figure
          id="yield"
          title="Making waiting threads give up their core ended the stall but slowed normal replies"
          lede="llama.cpp changed so that a thread waiting at a checkpoint gives up its core after a set number of checks: how fast it wrote with six cores out of use, and normally against the unchanged code."
          note={`llama.cpp's benchmark on the same three turns of Qwen3 4B: the changed waits on phones E and D with 6 or 4 threads, the unchanged code with 2 threads against 6 on phone B. The change gives the core up with sched_yield. Normally, after 10,000 checks it slowed some turns to ${y.normal10kShare[0]}% to ${y.normal10kShare[1]}% of the unchanged speed and left the others alone; after 1,000,000 it was within run-to-run variation. The 2-thread row is against 6 threads, ${range(y.normal2)} against ${range(y.normal6)} tok/s. A number of checks between the two was not tried.`}
        >
          <Aligned
            label="The wait"
            head={["Writing, six cores out of use", "Writing normally, against unchanged"]}
            rows={[
              {
                label: "Unchanged, 6 threads: never gives up its core",
                cells: [
                  { value: 0, shown: "no turn finished in 300 s" },
                  { value: 100, shown: "100%" },
                ],
              },
              {
                label: "Gives it up after 10,000 checks",
                on: true,
                cells: [
                  { value: y.paused10k[1], low: y.paused10k[0], shown: `${range(y.paused10k)} tok/s` },
                  { value: y.normal10kShare[1], low: y.normal10kShare[0], shown: `${y.normal10kShare[0]}% to ${y.normal10kShare[1]}%` },
                ],
              },
              {
                label: "Gives it up after 1,000,000 checks",
                cells: [
                  { value: y.paused1m[1], low: y.paused1m[0], shown: `${range(y.paused1m)} tok/s` },
                  { value: 100, shown: "about 100%" },
                ],
              },
              {
                label: "Unchanged, 2 threads",
                cells: [
                  { value: y.stockPaused2, shown: `${y.stockPaused2} tok/s` },
                  { value: twoOfSix, shown: `${twoOfSix}% of 6 threads` },
                ],
              },
            ]}
          />
        </Figure>

        <Figure
          id="forced"
          title="In two throttles forced by heat, the run with the guard kept writing"
          lede="Tokens written after the phone took six cores out of use on its own, in two runs heated until it did: one without the guard, one with it."
          note={`Snapdragon phone A, Qwen3 4B, 4 threads, a 19-token prompt and up to 256 tokens. The cores were first seen out of use at ${ft.off.onC.toFixed(2)} and ${ft.on.onC.toFixed(2)} °C and back below 70 °C, ${ft.off.pauseS} and ${ft.on.pauseS} s later. The run without the guard reached ${offEnd[1]} tokens ${onEnd[0] - offEnd[0]} s before the run with it because its cores came back ${ft.on.pauseS - ft.off.pauseS} s sooner; with a 30 s pause set by hand, replies with the guard finished in ${range(g.shortPauseOn)} s against ${range(g.shortPauseOff)} s without (Every number). The heaters stopped when a switch was seen on, so these pause lengths say nothing of how long the model's own load would keep one going. The lines step to each logged progress count, about four a second.`}
        >
          <TimeLines
            series={[
              { name: "With the guard", points: ft.on.points },
              { name: "Without it", points: ft.off.points },
            ]}
            xMax={75}
            xStep={15}
            yMax={256}
            yStep={64}
            unit="Tokens"
            xLabel="Seconds since the cores went out of use"
            hover="{x} s after the cores went out of use"
            hoverUnit="tokens written"
            summary={`Tokens written after heat took six cores out of use, one run each: with the guard, ${ft.on.afterFallback} a second between progress records after it fell back to 2 threads; without it, ${ft.off.inPause} a second until the cores were seen back ${ft.off.pauseS} s in.`}
            band={{ from: 0, to: ft.off.pauseS, label: "Out of use in both runs" }}
            spans={{ at: [{ from: ft.off.pauseS, to: ft.on.pauseS }], label: "Still out of use in the run with the guard" }}
            marker={{ series: "With the guard", x: ft.on.guard[0], label: "Falls back to 2 threads" }}
            stops={[0, 10, 20, 30, 40, 50, 60, 70]}
          />
        </Figure>

        <Figure
          id="pause"
          title="With six cores out of use, the guard keeps the reply going"
          lede="Tokens written after six cores were taken out of use by hand, 10 seconds into a reply, with an earlier build of the guard and without."
          note={`Snapdragon test phone D, Qwen3 4B, 4 threads, a ${grouped(1751)}-token prompt, the six cores kept out of use to the end. The guard fell back to 2 threads ${Math.round(heldFall.at)} s in; each flat step in its line after that is a try at 4 threads, which with the cores still out stalled for one step of ${g.tryCostS[0]} to ${g.tryCostS[1]} s before it fell back again. The run without it wrote ${unguarded} tokens before its watchdog stopped it.`}
        >
          <TimeLines
            series={[
              { name: "With the guard", points: heldPause.with.points },
              { name: "Without it", points: heldPause.without.points },
            ]}
            xMax={300}
            xStep={60}
            yMax={1000}
            yStep={250}
            unit="Tokens"
            xLabel="Seconds since six cores went out of use"
            hover="{x} s after the cores went out of use"
            hoverUnit="tokens written"
            summary={`Tokens written through a hard throttle set by hand: with the guard the count climbs to ${heldPause.with.points.at(-1)![1]}; without it, to ${unguarded}.`}
            band={{ from: 0, to: 300, label: "Six cores out of use" }}
            marker={{ series: "With the guard", x: heldFall.at, label: "Falls back to 2 threads" }}
            stops={[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300]}
          />
        </Figure>

        <Figure
          id="return"
          title="With the pause set by hand on a Snapdragon 8 Gen 2, the early try came back within about a second"
          lede="How long after the cores came back the app's engine was writing with 4 threads again: with the guard trying as soon as its steps speed up, and with only its try every 30 s."
          note={`Snapdragon 8 Gen 2, Qwen3 4B, a ${grouped(1751)}-token prompt, the phone's own pause switch set by hand for 30 s. Bars marked "ms marker" are timed from a log line written just after the switch, to the millisecond; the others are approximate, measured from a whole-second timestamp logged after the switch. In pauses that stayed for about 9 minutes, the early try made ${span(heldEarly.map((r) => r.earlyTries))} false try in each run beside its ${span(heldEarly.map((r) => r.tries - r.earlyTries))} scheduled ones (${span(heldTimer.map((r) => r.tries))} with the schedule alone), each a stalled step of about ${Math.round(Math.min(...heldEarly.flatMap((r) => r.failedMs)) / 1000)} to ${Math.round(Math.max(...heldEarly.flatMap((r) => r.failedMs)) / 1000)} s; with no pause it made ${quiet.tries === 0 ? "none" : quiet.tries}.`}
        >
          <Aligned
            label="Run"
            head={["Back to 4 threads"]}
            rows={returns.map((r, i) => {
              const n = returns.slice(0, i + 1).filter((x) => x.early === r.early).length;
              return {
                label: `${r.early ? "Early try" : "30 s schedule only"}, run ${n}${r.exact ? ", ms marker" : ", approx."}`,
                on: r.early,
                cells: [{ value: r.backS!, shown: `${r.backS!.toFixed(1)} s` }],
              };
            })}
          />
        </Figure>

        <Figure
          id="benchmark"
          title={`Nonstop benchmark work did reach the hard throttle, ${Math.round(benchmarkHeat.firstThrottle)} minutes in`}
          lede="The board sensor through the benchmark run that logged the natural hard throttles."
          note={
            <>
              Snapdragon test phone C, 3 November: Qwen3 1.7B&apos;s warm-up and its nine pairings of CPU, GPU and NPU from the{" "}
              <Go href="/experiments/prefill-decode/" className="underline decoration-ink/30 underline-offset-4 hover:decoration-ink">
                prefill and decode study
              </Go>
              , then Qwen3 4B, back to back with only 2-minute waits to cool, {Math.round(benchmarkHeat.minutes)} minutes in all. The sensor read {benchmarkHeat.startC} °C at the start and {benchmarkHeat.warmup.c} °C after the{" "}
              {benchmarkHeat.warmup.minutes}-minute warm-up, and was logged every 2 seconds only from minute {Math.round(benchmarkHeat.denseFrom)}, so the line starts there. Mean of
              each 30 s.
            </>
          }
        >
          <TimeLines
            series={[{ name: "Benchmark, nonstop", points: benchmarkHeat.points, color: 3 }]}
            xMin={60}
            xMax={160}
            xStep={20}
            yMin={40}
            yMax={80}
            yStep={10}
            unit="°C"
            xLabel="Minutes into the run"
            hover="Minute {x} of the run"
            hoverUnit="°C"
            summary={`The board sensor through a nonstop benchmark run: it reached ${pdTrigger.onC} °C ${Math.round(benchmarkHeat.firstThrottle)} minutes in, and the hard throttle came on ${benchmarkHeat.throttles.length} times.`}
            rule={{ y: pdTrigger.onC, label: `Hard throttle trips at ${pdTrigger.onC} °C` }}
            spans={{ at: benchmarkHeat.throttles, label: "Hard throttle on" }}
            stops={[70, 80, 90, 100, 110, 120, 130, 140, 150]}
            digits={1}
          />
        </Figure>

        <Figure
          id="use"
          title="The trip sensor through six chat sessions"
          lede="The board sensor that trips the hard throttle, through three chat sessions on one Snapdragon phone and three more run back to back on another."
          note={`Mean of each 30 s. Phones D and A in the rack, screen on, Qwen3 4B, 4 threads, the guard on, the study's nine conversations with each reply kept in the history. The guard logged no fallback in any of the ${pdFix.sessionTurns} turns of chat, on phones D and A and the POCO. On phone A each session started the moment the one before ended, at minutes ${longSession.starts[1]} and ${longSession.starts[2]}, so that line counts from the first session's start; its closest point to the trip was ${longSession.peak} °C, and none of the phone's eleven switches of this kind was seen on in any of its ${grouped(longSession.samples)} samples, about one a second, though a crossing shorter than the gap between samples would not show.`}
        >
          <TimeLines
            series={[
              ...sessionHeat.map((s) => ({ name: s.pause === "none" ? "No break" : `${s.pause} between turns`, points: s.points })),
              { name: "No break, 3 in a row", points: longSession.points },
            ]}
            xMax={100}
            xStep={20}
            yMin={30}
            yMax={80}
            yStep={10}
            unit="°C"
            xLabel="Minutes since the session began"
            hover="Minute {x}"
            hoverUnit="°C"
            summary={`The XO thermistor through chat sessions: with 30 s between turns it peaked at ${sessionHeat[0].peak} °C, with 5 s at ${sessionHeat[1].peak}, with none at ${sessionHeat[2].peak}, and through three with none back to back, ${Math.round(longSession.minutes)} minutes, at ${longSession.peak}; the hard throttle trips at ${pdTrigger.onC}.`}
            rule={{ y: pdTrigger.onC, label: `Hard throttle trips at ${pdTrigger.onC} °C` }}
            stops={[0, 10, 20, 30, 40, 50, 60, 70, 80, 90]}
            digits={1}
          />
        </Figure>

        <Figure
          id="cost"
          title="A fixed 2 threads costs more on MediaTek"
          lede="2 threads against 4 with no cores taken out of use, at the same realistic reply length on both phones."
          note={`Medians of two runs each, a ${grouped(1751)}-token prompt and up to ${grouped(1024)} tokens of reply: Snapdragon phone D, and a POCO X8 Pro Max on USB power. The Snapdragon's other test disagrees with phone D on writing: there 2 threads wrote ${signed(twoVsFourA)} than 4 on phone A's 19-token prompt (medians of three).`}
        >
          <PairBars
            a="Snapdragon 8 Elite Gen 5"
            b="MediaTek MT6991"
            shortA="Snapdragon"
            shortB="MediaTek"
            shared
            rows={[
              {
                label: "Writing the reply",
                detail: "How much slower 2 threads are than 4",
                a: { value: slower(g.noPause2, g.noPause4), shown: `${slower(g.noPause2, g.noPause4)}% slower` },
                b: { value: slower(pdFix.poco.two, pdFix.poco.four), shown: `${slower(pdFix.poco.two, pdFix.poco.four)}% slower` },
              },
              {
                label: "The first token of the reply",
                detail: "How much later it comes with 2 threads",
                a: { value: later(g.firstToken2S, g.firstToken4S), shown: `${later(g.firstToken2S, g.firstToken4S)}% later` },
                b: { value: later(pdFix.poco.firstToken2S, pdFix.poco.firstToken4S), shown: `${later(pdFix.poco.firstToken2S, pdFix.poco.firstToken4S)}% later` },
              },
            ]}
          />
        </Figure>

        <More
          id="numbers"
          title="Every number"
          summary="How the app picks its threads, the guard's runs, where the threads ran, the six natural throttles, every chat session and the thread counts"
        >
          <Table
            label="How many threads the app picks"
            head={["When", "Writing the reply (decode)", "Reading the prompt (prefill)"]}
            min="36rem"
            rows={rules.map((r) => [r.when, r.write, r.read])}
          />
          <Note>
            The app&apos;s rules, from its heat policy and its stall guard. Before each reply, half the cores, never under 2 or over 6. Warm is Android&apos;s light or moderate heat
            status, hot is severe, very hot is critical or worse.
          </Note>
          <Table
            label="The guard against six cores taken out of use by hand"
            head={["Six cores out of use", "With the guard", "Without it", "What the guard did"]}
            min="44rem"
            rows={[
              [
                "For the rest of the reply",
                `${g.pausedOn[0]} to ${g.pausedOn[1]} tok/s`,
                `${g.pausedOff[0]} to ${g.pausedOff[1]} tok/s`,
                `Fell back ${g.fellBackHeldS[0]} to ${g.fellBackHeldS[1]} s in; each try at 4 threads cost one stalled step of ${g.tryCostS[0]} to ${g.tryCostS[1]} s`,
              ],
              [
                "For 30 seconds, mid-reply",
                `Reply written in ${g.shortPauseOn[0]} to ${g.shortPauseOn[1]} s`,
                `${range(g.shortPauseOff)} s`,
                `Fell back ${g.fellBackShortS[0]} to ${g.fellBackShortS[1]} s in; back to 4 threads ${g.returnedAfterS[0]} to ${g.returnedAfterS[1]} s after it ended`,
              ],
              [
                "None logged",
                `${g.noPause4Guard} tok/s, and 8.90 in a run where it fell back`,
                `${g.noPause4[0]} and ${g.noPause4[1]} tok/s`,
                "Nothing in one run. In another, two steps of 3.9 and 4.8 s with no logged switch set, and it fell back for the last 10 s",
              ],
            ]}
          />
          <Note>
            Snapdragon test phone D, Qwen3 4B, a {grouped(1751)}-token prompt, up to {grouped(1024)} tokens; three runs with the guard and three without for cores out of use to the
            end, three and two for cores out of use for 30 seconds. In the latest 30-second run the guard fell back {Math.round(shortFall.at)} s in and was back{" "}
            {Math.round(shortBack.at - shortPause.pauseSeconds.with)} s after the cores came back, at its first try.
          </Note>
          <Note>
            The scheduler traces (phone A, 2 s each): normally the six engine threads ran in {grouped(tr.normal.stretches.count)} stretches with a median of{" "}
            {tr.normal.stretches.medianMs} ms; with six cores out of use, in {grouped(tr.paused.stretches.count)} with a median of {tr.paused.stretches.medianMs} ms. Then cores 0
            and 1 ran engine threads {pct(tr.paused.cores[0].engine)}% and {pct(tr.paused.cores[1].engine)}% of the time and other tasks {pct(tr.paused.cores[0].other)}% and{" "}
            {pct(tr.paused.cores[1].other)}%, and cores 2 to 7 logged {tr.paused.cores.slice(2).every((c) => c.events === 0) ? "no switch at all" : "a few switches"}.
          </Note>
          <Table
            label="Six natural hard throttles, logged every 2 seconds"
            head={["On", "Off", "Length", "Decoding", "Decode stuck"]}
            min="36rem"
            rows={pdStall.events.map((e) => [e.on, e.off, `${e.seconds} s`, `${e.decode}, ${e.model}`, e.stuck || "No"])}
          />
          <Note>
            3 November 2026, during the prefill and decode matrix: each time the CPU was writing the reply, it was stuck while the cores were out of use, to within a few seconds.
            The NPU kept writing through its throttle.
          </Note>
          <Note>
            An earlier run on phone B, with llama.cpp&apos;s own benchmark and the phone&apos;s own throttles, sampled every 2 s, recorded where the threads ran: during hard
            throttles the busy ones were on cores 0 and 1 in 99.7% of samples, at a median {Math.round(threadPlacement.paused.share * 100)}% of a core each, against all 8 cores
            the rest of the time. A sample shows only the last core a thread ran on.
          </Note>
          <Table
            label="The hard throttle forced by heat"
            head={["Run", "Heated", "Cores out of use", "Reading the 19-token prompt", "Writing while out of use", "The guard"]}
            min="52rem"
            rows={[
              [
                "Without the guard",
                `${ft.off.heatMinutes} min from ${ft.off.heatFromC} °C`,
                `First seen at ${ft.off.onC.toFixed(1)} °C, about ${ft.off.pauseS} s`,
                `${secs(ft.off.promptMs)} s`,
                `${ft.off.inPause} tok/s`,
                "Off",
              ],
              [
                "With the guard",
                `${ft.on.heatMinutes} min from ${ft.on.heatFromC} °C`,
                `First seen at ${ft.on.onC.toFixed(1)} °C, about ${ft.on.pauseS} s`,
                `${secs(ft.on.promptMs)} s`,
                `${ft.on.inPause} tok/s, ${ft.on.afterFallback} after the fall-back`,
                `Fell back ${ft.on.guard[0]} s in`,
              ],
              ["Cool, before heating", "", "", `${ft.cool.map((c) => c.promptMs).join(" and ")} ms`, `${ft.cool.map((c) => c.decode).join(" and ")} tok/s`, "Off, then on"],
            ]}
          />
          <Note>
            Snapdragon phone A, the build with the guard&apos;s final rules. The edges of each stretch come from a log read about once a second. In a third run with the guard,
            started after the cores had come back (board at {ft.afterTrip.xo} °C), a decode step took {(ft.afterTrip.stepMs / 1000).toFixed(1)} s against a normal{" "}
            {ft.afterTrip.normalMs} ms with none of the eleven switches seen on in the {ft.afterTrip.sampled} samples during the stall, while the hottest CPU sensor fell from{" "}
            {ft.afterTrip.cpuBefore} to {ft.afterTrip.cpuLow} °C; the guard fell back.
          </Note>
          <Table
            label="Chat sessions against the throttle"
            head={["Phone", "Between turns", "Turns", "Hottest", "Hard throttle (Snapdragon) or Android status (POCO)", "Decode, tok/s", "First token, s, median (longest)"]}
            min="52rem"
            rows={pdFix.sessions.map((r) => [r.phone, r.pause, `${r.turns} in ${r.minutes} min`, r.peak, r.hard, r.decode.toFixed(1), r.first])}
          />
          <Note>
            XO is the board sensor that trips the hard throttle. The POCO&apos;s rows give Android&apos;s thermal status, since an app cannot read its throttle.
            The two-minute first tokens followed a cache miss of {pdFix.cacheMiss.tokens} tokens whose cause was not traced.
          </Note>
          <Table
            label="2 threads against 4, no cores taken out of use"
            head={["Phone", "Writing, tok/s, 4 then 2 threads", "First token, s, 4 then 2 threads"]}
            min="36rem"
            rows={[
              ["Snapdragon", `${g.noPause4.join(", ")}; ${g.noPause2.join(", ")}`, `${g.firstToken4S.join(" to ")}; ${g.firstToken2S.join(" to ")}`],
              ["MediaTek", `${pdFix.poco.four.join(", ")}; ${pdFix.poco.two.join(", ")}`, `${pdFix.poco.firstToken4S.join(" to ")}; ${pdFix.poco.firstToken2S.join(" to ")}`],
            ]}
          />
          <Table
            label="Each thread count at a realistic length"
            head={["Threads", "Reading the prompt, normally", "With six cores out of use", "Writing, normally", "With six cores out of use", "Tokens compared"]}
            min="52rem"
            rows={real.map((r) => [
              `${r.threads}`,
              r.r.promptS.normal.map((x) => `${x} s`).join(", "),
              r.r.promptS.paused.map((x) => `${x} s`).join(", "),
              r.pairs.map((d) => `${d.normal}`).join(", ") + " tok/s",
              r.pairs.map((d) => `${d.paused}`).join(", ") + " tok/s",
              r.pairs.map((d) => `${d.from} to ${d.to}${d.crossRound ? "*" : ""}`).join(", "),
            ])}
          />
          <Note>
            Snapdragon phone F, a {grouped(1751)}-token prompt and up to 400 tokens; the table lists the measurements counted. For reading, normally means runs with no cores out of
            use and runs where they went out of use only after reading. In writing, the paused window starts at its first progress line at least 1 s after the switches were
            written. The logs keep counts, not the tokens, so that a pair&apos;s two replies matched is not shown. * against the first round&apos;s normal run, which the second
            round did not reach. The run left out wrote tokens {late.early.from} to {late.early.to} at {late.early.rate} tok/s while two threads were on cores 6 and 7; measured
            after that, it wrote {late.after!.paused} tok/s against {late.after!.normal}, as the first round&apos;s 4-thread run did.
          </Note>
          <Note>
            The thread count also changes the text: 6 threads against 2 changed {pdFix.agreement.changed} of {pdFix.agreement.of} replies, while the same count gave identical
            replies on two phones.
          </Note>
        </More>
      </Section>

      <Section id="method" title="How we ran it">
        <Rows>
          <Row label="Phones">
            {pdPhone.soc} phones A, B, C, D, E and F, Qualcomm&apos;s reference design, in Qualcomm Device Cloud&apos;s rack, root shell, AC power, 3 to 11 November 2026. A
            Snapdragon 8 Gen 2 (SM8550) phone for the early-return test only, its own pause switch set by hand, which leaves its three little cores. A POCO X8 Pro Max (MediaTek
            Dimensity 9500s) on USB power for two sessions and 2 threads against 4. The Snapdragon 8 Elite Gen 5&apos;s and the POCO&apos;s specifications are in{" "}
            <a href="#phones" className="underline decoration-ink/30 underline-offset-4 hover:decoration-ink">
              the first figure of the results
            </a>
            .
          </Row>
          <Row label="Cores out of use">
            For the tests we flipped the phone&apos;s own two switches by hand after letting the phone cool, as root on the rack phones, which an app cannot do, and checked in
            samples about a second apart that work then ran only on cores 0 and 1; samples cannot rule out work on other cores between them. Twice, on phone A, we heated it with
            busy loops and memory-copy loops at full brightness until the switches came on by themselves.
          </Row>
          <Row label="Runtime">
            llama.cpp&apos;s benchmark, built from {pdPhone.llamacpp}, on B and C for the natural-heat runs, on B for the first runs by hand, and on E and D for the profile and the
            llama.cpp change. The app&apos;s own engine, on llama.cpp v0.8.0 (8642541b), every decode step timed, on A for the thread counts and the scheduler traces, on F for the
            thread counts at a realistic length, on D for the guard and the sessions, and on A for the longest sessions and the forced throttle.
          </Row>
          <Row label="Model">Qwen3 4B in Q4_0 for every run set up for this post; the six logged throttles came from the matrix, on Qwen3 1.7B and 4B.</Row>
          <Row label="The guard">
            Two slow steps in a row (over a quarter of a second, and more than 8 times the recent normal step or more than 2 s over it; before the guard has seen enough steps,
            any step over 1.5 s) drop decode and prompt reading to 2 threads. After at least four steps at 2 threads it tries its count again every 30 s, or at once when two
            2-thread steps in a row come 1.6 times faster than usual; a try keeps the planned count if its step is within 3 times the recent 2-thread step and within 2 s of it.
            A fallback carries over to later replies until a try works, which restores both counts.
          </Row>
        </Rows>
      </Section>

      <Section id="limits" title="Limits">
        <Rows>
          <Row label="One chip">
            Taking cores out of use is a Qualcomm mechanism. The stall, the guard&apos;s fall-back and the chat sessions against the hard throttle were measured on the SM8850
            only, and the early return to 4 threads only on an SM8550, with its own pause switch. The MediaTek phone checked what 2 threads cost and, in two chat sessions,
            that the guard stays quiet.
          </Row>
          <Row label="Cores taken out by hand">
            The final rules have met cores out of use once, in a throttle forced by heat rather than by chat; the runs with cores taken out by hand used earlier builds. One of {g.pausesSet} attempts by hand did not hold and two more
            probably did not; those runs are left out.
          </Row>
          <Row label="What the guard misses">
            Cores going out of use while the prompt is being read: in the forced throttle 19 tokens took {secs(ft.on.promptMs)} s with the guard on, and with the cores out of use
            by hand and the guard off the {grouped(1751)}-token prompt took {Math.round(rl(4).readPaused)} s at 4 threads against {Math.round(rl(2).readPaused)} at 2, one run each;
            what the guard would change there was not measured. And twice it fell back on steps of about 4 s with none of the logged switches on, once when the logger read three of
            the phone&apos;s eleven switches of this kind and once when it read all eleven; the cause is not known.
          </Row>
          <Row label="The sessions">
            Rack phones and a phone on a desk, not in a hand or a pocket; a longer session or a warmer room was not tested.
          </Row>
          <Row label="Not measured">Energy and battery; which version of a reply the thread count changed is better.</Row>
        </Rows>
      </Section>
    </Post>
  );
}
