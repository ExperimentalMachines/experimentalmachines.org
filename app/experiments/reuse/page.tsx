import type { Metadata } from "next";
import CopyBlock from "@/components/reuse/CopyBlock";
import { talkLinks, talks } from "@/lib/talks";
import { reuseRuns, reuseSource, type ReuseCase, type ReuseRun } from "@/lib/reuse-data";
import { ATTENTION, CASE_LABELS, ms, pathLabel, replyDiffers, sameReplyLine, span, verdict, type CaseName } from "@/lib/reuse-parse";

export const metadata: Metadata = {
  title: "When the KV Cache Cannot Roll Back: results",
  description:
    "A four-case test of KV cache prefix reuse on Android: what happened before turn two, then whether turn two kept the cache, on ExecuTorch and llama.cpp. One phone is measured so far; every number is generated from the committed results.",
};

const CASES: CaseName[] = ["end", "budget", "cancel", "edit"];

// The talk this page reports, as the site already lists it (lib/talks.ts); time and room from the
// conference schedule.
const talk = talks.find((t) => t.href === "/conferences/pytorch-day-japan/")!;

// The talk's column order: ExecuTorch, then llama.cpp full attention, then the hybrid.
const rank = (r: ReuseRun) => (r.runtime.startsWith("executorch") ? 0 : ATTENTION[r.model] === "full attention" ? 1 : 2);
const runs = [...reuseRuns].sort((a, b) => rank(a) - rank(b));
const shortSha = reuseSource.sha.slice(0, 7);
const LLAMA_ROWS = "pa3q/lc-Llama-3.2-1B-Instruct-Q4_0.boundary.jsonl";
const TESTS = `${reuseSource.repo}/tree/${reuseSource.sha}/core/engine/src/androidTest/kotlin/io/github/alpharomercoma/openweights/core/engine`;
// While the data comes from an open pull request, its commit is fetched through GitHub's pull
// request ref, which stays after the branch is deleted or the pull request is squash-merged.
const PR_REF = reuseSource.status === "open pull request" ? `\ngit fetch origin refs/pull/${reuseSource.pr.split("/").pop()}/head` : "";
const CHECKOUT = `git clone ${reuseSource.repo}.git\ncd openweights${PR_REF}\ngit checkout ${reuseSource.sha}`;
// Model files, pinned to each repository's last commit before the 16 November 2026 run. None of
// the four files has changed since (same size and SHA-256 on main as at these commits, checked
// 8 December 2026), and the two GGUFs match the sizes and SHA-256 openweights logged on 16
// November (tools/mediatek/results/2026-11-16-mt6989/gguf-sums.txt). The GGUF repositories are
// the ones openweights' download script names (tools/mediatek/phone/dl.sh).
const HF = "https://huggingface.co";
const ET_REPO = "experimentalmachines/LFM2.5-1.2B-Instruct-ExecuTorch";
const ET_REV = "8184ae83cf4da8d5d337baa31197c6b85535dc3e";
const LLAMA_REPO = "bartowski/Llama-3.2-1B-Instruct-GGUF";
const LLAMA_REV = "067b946cf014b7c697f3654f621d577a3e3afd1c";
const LFM_REPO = "LiquidAI/LFM2.5-1.2B-Instruct-GGUF";
const LFM_REV = "8ed288026e23958ad9dfa92d53ed773a8eee7125";
const tree = (repo: string, rev: string) => `${HF}/${repo}/tree/${rev}`;
const file = (repo: string, rev: string, path: string) => `${HF}/${repo}/resolve/${rev}/${path}`;
const DL_SCRIPT = `${reuseSource.repo}/blob/${reuseSource.sha}/tools/mediatek/phone/dl.sh`;
const OUTPUT = "/sdcard/Android/data/io.github.alpharomercoma.openweights.core.engine.test/files/eval-results/";
// The write-up of the talk's two reply-ending cases, on openweights main at the same commit.
const REPLY_END =
  "https://github.com/ExperimentalMachines/openweights/blob/112e5a253ca54f00c76e89ca0fed093bfab48ba8/docs/research/reply-end-and-reuse.md";
// openweights main at the commit that added the README's USB steps (10 December 2026).
const USB_STEPS =
  "https://github.com/ExperimentalMachines/openweights/blob/112e5a253ca54f00c76e89ca0fed093bfab48ba8/tools/snapdragon/results/2026-11-16-reuse-boundary/README.md#run-it-yourself";
const ET_PTE = "LFM2.5-1.2B-Instruct-8da4w-gptq-4k.pte";
const ET_TOK = "LFM2.5-1.2B-Instruct-8da4w-gptq-4k.tokenizer.json";
const LLAMA_GGUF = "Llama-3.2-1B-Instruct-Q4_0.gguf";
const LFM_GGUF = "LFM2.5-1.2B-Instruct-QAD-Q4_0.gguf";
const DOWNLOADS = [
  "mkdir -p models",
  `curl -L -o models/${ET_PTE} ${file(ET_REPO, ET_REV, `xnnpack/${ET_PTE}`)}`,
  `curl -L -o models/${ET_TOK} ${file(ET_REPO, ET_REV, "tokenizer.json")}`,
  `curl -L -o models/${LLAMA_GGUF} ${file(LLAMA_REPO, LLAMA_REV, LLAMA_GGUF)}`,
  `curl -L -o models/${LFM_GGUF} ${file(LFM_REPO, LFM_REV, LFM_GGUF)}`,
].join("\n");
const BUILD = "./gradlew :core:engine:assembleDebugAndroidTest\n# writes core/engine/build/outputs/apk/androidTest/debug/engine-debug-androidTest.apk";
// The settings of the 9 December 2026 Test Lab runs (Galaxy S25 Ultra, Android 16), one run per column.
const FTL = [
  "APK=core/engine/build/outputs/apk/androidTest/debug/engine-debug-androidTest.apk",
  "T=io.github.alpharomercoma.openweights.core.engine",
  "D=/data/local/tmp/openweights",
  'ftl() { gcloud firebase test android run --type instrumentation --app "$APK" --test "$APK" \\',
  "  --device model=pa3q,version=36,locale=en,orientation=portrait --timeout 45m \\",
  '  --directories-to-pull /sdcard/Android/data/$T.test/files/eval-results "$@"; }',
  "",
  "# ExecuTorch, LFM2.5",
  'ftl --test-targets "class $T.ExecuTorchOnDeviceTest#reuseBoundaries" \\',
  `  --environment-variables "^:^coolBelowC=45:coolLimitS=60:temperature=0:pte=$D/${ET_PTE}:tokenizer=$D/${ET_TOK}" \\`,
  `  --other-files "$D/${ET_PTE}=models/${ET_PTE},$D/${ET_TOK}=models/${ET_TOK}"`,
  "",
  "# llama.cpp, Llama 3.2 (full attention)",
  'ftl --test-targets "class $T.eval.WarmPrefixEval#reuseBoundaries" \\',
  `  --environment-variables "^:^coolBelowC=45:coolLimitS=60:gguf=$D/${LLAMA_GGUF}" \\`,
  `  --other-files "$D/${LLAMA_GGUF}=models/${LLAMA_GGUF}"`,
  "",
  "# llama.cpp, LFM2.5 (hybrid)",
  'ftl --test-targets "class $T.eval.WarmPrefixEval#reuseBoundaries" \\',
  `  --environment-variables "^:^coolBelowC=45:coolLimitS=60:gguf=$D/${LFM_GGUF}" \\`,
  `  --other-files "$D/${LFM_GGUF}=models/${LFM_GGUF}"`,
].join("\n");

// The USB steps from the openweights README ("Run it yourself", at USB_STEPS), filled in with this page's three models.
const USB = [
  "./gradlew :core:engine:assembleDebugAndroidTest",
  "adb install -r -t core/engine/build/outputs/apk/androidTest/debug/engine-debug-androidTest.apk",
  "adb shell mkdir -p /data/local/tmp/openweights",
  "",
  "P=io.github.alpharomercoma.openweights.core.engine",
  "R=$P.test/androidx.test.runner.AndroidJUnitRunner",
  "D=/data/local/tmp/openweights",
  "",
  "# ExecuTorch, LFM2.5 (greedy)",
  `adb push models/${ET_PTE} models/${ET_TOK} $D/`,
  "adb shell am instrument -w -r -e class $P.ExecuTorchOnDeviceTest#reuseBoundaries \\",
  `  -e temperature 0 -e pte $D/${ET_PTE} -e tokenizer $D/${ET_TOK} $R`,
  "",
  "# llama.cpp, Llama 3.2 (full attention)",
  `adb push models/${LLAMA_GGUF} $D/`,
  `adb shell am instrument -w -r -e class $P.eval.WarmPrefixEval#reuseBoundaries -e gguf $D/${LLAMA_GGUF} $R`,
  "",
  "# llama.cpp, LFM2.5 (hybrid)",
  `adb push models/${LFM_GGUF} $D/`,
  `adb shell am instrument -w -r -e class $P.eval.WarmPrefixEval#reuseBoundaries -e gguf $D/${LFM_GGUF} $R`,
  "",
  "mkdir -p results",
  "adb pull /sdcard/Android/data/$P.test/files/eval-results results/",
  "python3 tools/snapdragon/results/2026-11-16-reuse-boundary/boundary.py results/eval-results/*.boundary.jsonl",
].join("\n");

const A = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer" className="text-blue hover:text-blue-deep">
    {children}
  </a>
);

function Section({ id, title, lede, children }: { id: string; title: string; lede?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-14 border-t border-rule">
      <div className="mx-auto max-w-6xl px-6 py-14 sm:py-16">
        <h2 className="display text-3xl font-bold tracking-tight sm:text-4xl">{title}</h2>
        {lede && <p className="mt-3 max-w-2xl text-lg leading-7 text-ink-soft">{lede}</p>}
        <div className="mt-8">{children}</div>
      </div>
    </section>
  );
}

function Cell({ c, run }: { c: ReuseCase; run: ReuseRun }) {
  const words = verdict(c, run);
  const kept = c.n > 0 && !c.kept.includes(0);
  if (c.n === 0) {
    return <td className="py-3 pr-4 align-top text-ink-soft">no eligible pairs</td>;
  }
  return (
    <td className="py-3 pr-4 align-top">
      <p className={`font-medium ${kept ? "text-blue" : ""}`}>{words}</p>
      <p className="mt-1 text-ink-soft">
        read {span(c.read)}, kept {span(c.kept)}
      </p>
      <p className="text-ink-soft">
        prefill {ms(c.prefill)}; reset {ms(c.resetPrefill)}
      </p>
      <p className={replyDiffers(c) ? "font-bold text-ink" : "text-ink-soft"}>{sameReplyLine(c)}</p>
    </td>
  );
}

export default function Reuse() {
  const pairs = runs.length ? runs[0].cases[0].n : 0;
  return (
    <main id="main">
        <section id="top" className="scroll-mt-14">
          <div className="mx-auto max-w-6xl px-6 pb-14 pt-14 sm:pt-20">
            <p className="text-sm text-ink-soft">
              <A href={talkLinks.japan.listing}>PyTorch Day Japan</A>, {talk.date}, 17:15, 2F Hall. A talk by {talk.speakers?.join(" and ")}.{" "}
              <a href={talk.href} className="text-blue hover:text-blue-deep">
                About the talk
              </a>
            </p>
            <h1 className="display mt-3 max-w-4xl text-3xl font-bold leading-tight tracking-tight sm:text-5xl">
              {talk.fullTitle}
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-7 text-ink-soft">
              Turn one of a chat ends in one of three ways, or ends normally and then has its history edited. Then turn two arrives. Did the runtime keep
              the cache and read only the new tokens, or read the whole prompt again? Each case is compared with a run that starts from an empty cache, on
              three runtime and model setups in our Android app. One phone is measured so far; measurements from more phones are in progress.
            </p>
            <p className="mt-6 max-w-3xl text-sm leading-6 text-ink-soft">
              Source: <A href={reuseSource.results}>openweights {shortSha}</A>, <A href={reuseSource.json}>reuse-boundary.v1.json</A>,{" "}
              <A href={reuseSource.licenceUrl}>{reuseSource.licence}</A>. <a href={reuseSource.download} className="text-blue hover:text-blue-deep" download>
                Download the JSON
              </a>
              .
              {reuseSource.status === "open pull request" && (
                <>
                  {" "}
                  These results come from an <A href={reuseSource.pr}>open pull request</A> that has not been reviewed yet; the numbers match the
                  boundary.py output in the <A href={reuseSource.readme}>results README</A>.
                </>
              )}
            </p>
            <ul className="mt-6 flex flex-wrap gap-2 text-sm" aria-label="Phones">
              <li className="rounded-full border border-ink px-3 py-1">Galaxy S25 Ultra: measured</li>
              <li className="rounded-full border border-dashed border-rule px-3 py-1 text-ink-soft">Other phones: not yet measured</li>
            </ul>
          </div>
        </section>

        <Section
          id="results"
          title="Only a normal end kept the cache everywhere"
          lede={`When turn two arrived, was the cache kept? Galaxy S25 Ultra, greedy decoding. Each case ran ${pairs} times as a pair: one run on the cache turn one left (the reused run) and one from an empty cache (the reset run), in alternating order.`}
        >
          {runs.length === 0 ? (
            <p className="max-w-2xl text-ink-soft">
              Not yet imported. The numbers are in the <A href={reuseSource.readme}>results README</A>.
            </p>
          ) : (
            <>
              <div className="scroll-cue overflow-x-auto" tabIndex={0} role="region" aria-label="Results table, scrolls sideways on small screens">
                <table className="w-full min-w-[52rem] border-collapse text-sm">
                  <thead className="text-left">
                    <tr className="border-b border-rule align-bottom">
                      <th className="py-2 pr-4 font-normal text-ink-soft">What happened before turn two</th>
                      {runs.map((run) => {
                        const label = pathLabel(run);
                        return (
                          <th key={run.source} className="py-2 pr-4 font-medium">
                            {label.title}
                            <span className="block font-normal text-ink-soft">{label.note}</span>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody className="tabular-nums">
                    {CASES.map((name) => (
                      <tr key={name} className="border-b border-rule">
                        <th scope="row" className="py-3 pr-4 text-left align-top font-medium">
                          {CASE_LABELS[name]}
                        </th>
                        {runs.map((run) => (
                          <Cell key={run.source} c={run.cases.find((c) => c.case === name)!} run={run} />
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-4 max-w-2xl space-y-3 text-sm leading-6 text-ink-soft">
                <p>These results show how our app uses each runtime, not what the runtimes can do in general.</p>
                <p>
                  The four cases: a normal end on the end marker; a length limit, where turn one is cut after 8 tokens; a user cancel, a few tokens into
                  the reply; and an edited history, where turn one ends normally and one phrase in the middle of its user message is then changed.
                </p>
                <p>
                  Read and kept are tokens. When the runs of a case disagree, the cell shows the range. Prefill is the median over the reused runs, beside
                  the reset runs&apos; median. Milliseconds depend on the phone, so compare a case that kept the cache with one that read all again,
                  rather than the times themselves.
                </p>
                <p>
                  ExecuTorch&apos;s Java API does not expose a tokenizer, so on ExecuTorch our app estimates the token counts, partly from the length of
                  the text (an engine estimate). Read and kept are estimated separately there and need not add up to the reset run&apos;s count. llama.cpp reports its own
                  cache positions.
                </p>
                <p>
                  LFM2.5 1.2B is a hybrid model in both of its columns: it mixes attention with a recurrent state, which can only be restored to a point
                  saved earlier, not cut back to any token. On ExecuTorch, the full re-reads come from the runtime&apos;s interface, which can only append to the cache or reset it. Llama 3.2
                  1B uses full attention, so llama.cpp can cut its cache back to any earlier token.
                </p>
                <p>
                  &quot;Same reply as reset&quot; counts the pairs whose turn-two reply matched the reset run&apos;s. Where both runs read from scratch,
                  they did the same work, so their replies match without saying anything about reuse.
                </p>
                <p>
                  Each cell comes from the committed <A href={reuseSource.rows}>rows</A>. Pairs excluded by boundary.py&apos;s checks (turn one did not
                  end as its case intends, or it came out differently when run again): {runs.reduce((sum, r) => sum + r.pairsLeftOut, 0)}.
                </p>
              </div>
            </>
          )}
        </Section>

        <Section
          id="run"
          title="Run it yourself"
          lede="The test harness is open source and runs all four cases on both runtimes. It writes one JSON line for each turn two, reused or reset, and a short script summarises the lines."
        >
          <ol className="max-w-3xl list-decimal space-y-6 pl-5 leading-7">
            <li>
              Get the code at the commit this page uses. Some file names in the repository contain a colon, so check it out on macOS, Linux or WSL, not
              directly on Windows.
              <CopyBlock
                label="checkout command"
                text={CHECKOUT}
              />
            </li>
            <li>
              Download the three models into a <code>models</code> folder. The ExecuTorch tokenizer is saved under the model&apos;s name, because the app
              finds it by file name beside the .pte, not through <code>-e tokenizer</code>; under any other name the test stops with &ldquo;has no
              tokenizer beside it&rdquo;.
              <CopyBlock label="download commands" text={DOWNLOADS} />
              <p className="mt-2">
                They are the{" "}
                <A href={file(ET_REPO, ET_REV, "xnnpack/LFM2.5-1.2B-Instruct-8da4w-gptq-4k.pte")}>
                  <code className="break-all">LFM2.5-1.2B-Instruct-8da4w-gptq-4k.pte</code>
                </A>{" "}
                export and its <A href={file(ET_REPO, ET_REV, "tokenizer.json")}>tokenizer.json</A> from <A href={tree(ET_REPO, ET_REV)}>{ET_REPO}</A>,{" "}
                <A href={file(LLAMA_REPO, LLAMA_REV, "Llama-3.2-1B-Instruct-Q4_0.gguf")}>
                  <code className="break-all">Llama-3.2-1B-Instruct-Q4_0.gguf</code>
                </A>{" "}
                from <A href={tree(LLAMA_REPO, LLAMA_REV)}>{LLAMA_REPO}</A> and{" "}
                <A href={file(LFM_REPO, LFM_REV, "LFM2.5-1.2B-Instruct-QAD-Q4_0.gguf")}>
                  <code className="break-all">LFM2.5-1.2B-Instruct-QAD-Q4_0.gguf</code>
                </A>{" "}
                from <A href={tree(LFM_REPO, LFM_REV)}>{LFM_REPO}</A>, the repositories openweights&apos; <A href={DL_SCRIPT}>download script</A> names.
                The links point at each repository as it stood before the 16 November run. None of these files has changed since, and the two GGUF
                files match the sizes and SHA-256 hashes openweights logged that day.
              </p>
            </li>
            <li>
              Build the instrumented test APK, which carries both test classes (<A href={TESTS}>source</A>). It needs a JDK and the Android SDK; Gradle
              fetches the NDK it needs.
              <CopyBlock label="build command" text={BUILD} />
            </li>
            <li>
              Run the test method <code>reuseBoundaries</code> on a Firebase Test Lab phone, once per column. You need your own Firebase project with
              Test Lab enabled and a signed-in gcloud CLI. The models go to the phone with the run, so no bucket is needed.
              <CopyBlock label="Test Lab commands" text={FTL} />
              <ul className="mt-2 list-disc space-y-2 pl-5">
                <li>
                  <code>ExecuTorchOnDeviceTest</code> runs the ExecuTorch column; it needs <code>temperature=0</code>, without which the test fails.{" "}
                  <code>eval/WarmPrefixEval</code> runs the two llama.cpp columns, one model per run.
                </li>
                <li>
                  <code>pa3q</code> is the Galaxy S25 Ultra the results above come from; <code>gcloud firebase test android models list</code> shows the
                  others. The <code>cool</code> settings make each timed turn wait, up to 60 s, for the CPU to fall below 45 C.
                </li>
                <li>
                  Each run writes one file, named after the model file without its extension, to <code className="break-all">{OUTPUT}</code>, for
                  example <code>Llama-3.2-1B-Instruct-Q4_0.boundary.jsonl</code>. gcloud ends by printing a link to the run&apos;s results in Cloud
                  Storage; the file is under <code className="break-all">artifacts{OUTPUT.replace(/\/$/, "")}</code> there.
                </li>
              </ul>
              <p className="mt-2 text-sm text-ink-soft">
                These settings are the ones we ran on Test Lab on 9 December 2026: a Galaxy S25 Ultra, all three columns passed.
              </p>
              <p className="mt-4">
                Or on your own phone over USB: an arm64 phone on Android 12 or later with USB debugging allowed. Wake and unlock it and keep the
                screen on, because a sleeping phone slows the timings. On Windows, run these inside WSL, because some file names in the repo contain
                a colon. These are the adb steps from the openweights README (<A href={USB_STEPS}>Run it yourself</A>), with this page&apos;s three
                models filled in. We have not run them ourselves yet.
              </p>
              <CopyBlock label="USB commands" text={USB} />
            </li>
            <li>
              Summarise the rows with <A href={`${reuseSource.repo}/blob/${reuseSource.sha}/${reuseSource.dir}/boundary.py`}>boundary.py</A> (Python 3),
              from <code className="break-all">{reuseSource.dir}</code>. On the committed Galaxy S25 Ultra rows:
              <CopyBlock label="summary command" text={`python3 boundary.py ${LLAMA_ROWS}`} />
              <p className="mt-2 text-sm text-ink-soft">To summarise your own run, point it at your .boundary.jsonl file instead.</p>
            </li>
          </ol>
          <p className="mt-8 max-w-3xl leading-7">
            Two cases from the talk are not part of this test, because each needs its own export and hardware: Qwen3 replies that the runtime ended
            on &ldquo;!&rdquo;, so the next turn read the whole chat again (<A href={`${REPLY_END}#qwen3-int8-int4-the-runtimes-end-token-was-`}>the Qwen3
            finding</A>), and MediaTek&apos;s NPU, which stopped on a real end marker without passing it on (
            <A href={`${REPLY_END}#mediateks-npu-a-real-end-that-the-engine-did-not-believe`}>the MediaTek finding</A>). Both are written up in
            openweights, with their runs and the fixes.
          </p>
        </Section>
    </main>
  );
}
