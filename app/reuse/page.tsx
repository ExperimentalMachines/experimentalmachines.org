import type { Metadata } from "next";
import CopyBlock from "@/components/reuse/CopyBlock";
import { reuseRuns, reuseSource, type ReuseCase, type ReuseRun } from "@/lib/reuse-data";
import { ATTENTION, CASE_LABELS, ms, pathLabel, replyDiffers, sameReplyLine, span, verdict, type CaseName } from "@/lib/reuse-parse";

export const metadata: Metadata = {
  title: "When the KV cache cannot roll back",
  description:
    "A four-case test of KV cache prefix reuse on Android: how turn one ended, then whether turn two kept the cache, on ExecuTorch and llama.cpp. One phone measured so far; every number generated from the committed results.",
};

const CASES: CaseName[] = ["end", "budget", "cancel", "edit"];

// The talk's column order: ExecuTorch, then llama.cpp full attention, then the hybrid.
const rank = (r: ReuseRun) => (r.runtime.startsWith("executorch") ? 0 : ATTENTION[r.model] === "full attention" ? 1 : 2);
const runs = [...reuseRuns].sort((a, b) => rank(a) - rank(b));
const shortSha = reuseSource.sha.slice(0, 7);
const LLAMA_ROWS = "pa3q/lc-Llama-3.2-1B-Instruct-Q4_0.boundary.jsonl";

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
            <p className="text-sm text-ink-soft">PyTorch Day Japan, 10 December 2026</p>
            <h1 className="display mt-3 max-w-4xl text-3xl font-bold leading-tight tracking-tight sm:text-5xl">
              When the KV cache cannot roll back.
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-7 text-ink-soft">
              Turn one of a chat ends in one of four ways, then turn two arrives. Did the runtime keep the cache and read only the new tokens, or read the whole
              prompt again? Each case is run against a reset, on three runtime paths in our Android app. One phone measured so far; more are being gathered.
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
                  Data from an <A href={reuseSource.pr}>open pull request</A>, not yet reviewed; the numbers are the same{" "}
                  <A href={reuseSource.readme}>boundary.py output as the results README</A>.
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
          lede={`Before turn two, was the cache kept? Galaxy S25 Ultra, ${pairs} pairs per case, greedy decoding, arm order alternated.`}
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
                      <th className="py-2 pr-4 font-normal text-ink-soft">How turn one ended</th>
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
                <p>These are our app&apos;s paths, not a capability table for the runtimes.</p>
                <p>
                  Read and kept are tokens; when the pairs disagree the cell shows the range. Prefill is the median over the pairs, beside the reset arm&apos;s
                  median. Milliseconds depend on the phone; compare kept against read again. ExecuTorch&apos;s counts are the engine&apos;s estimates, because
                  its Java API has no tokenizer; llama.cpp&apos;s are the runtime&apos;s own positions.
                </p>
                <p>
                  &quot;Same reply as reset&quot; counts the pairs whose turn-two reply matched the reset arm&apos;s. Where both arms read from scratch they did
                  the same work, so their replies match without saying anything about reuse.
                </p>
                <p>
                  Each cell comes from the committed <A href={reuseSource.rows}>rows</A>; pairs left out by the test&apos;s checks:{" "}
                  {runs.reduce((sum, r) => sum + r.pairsLeftOut, 0)}.
                </p>
              </div>
            </>
          )}
        </Section>

        <Section
          id="run"
          title="Run it yourself"
          lede="The test is open source and runs all four cases on both runtimes. It writes one JSON row per turn two, and a short script summarises them."
        >
          <ol className="max-w-3xl list-decimal space-y-6 pl-5 leading-7">
            <li>
              The test is <code>reuseBoundaries</code> in two instrumented tests in{" "}
              <A href={`${reuseSource.repo}/tree/${reuseSource.sha}/core/engine/src/androidTest/kotlin/io/github/alpharomercoma/openweights/core/engine`}>
                openweights
              </A>
              : <code>ExecuTorchOnDeviceTest</code> for ExecuTorch and <code>eval/WarmPrefixEval</code> for llama.cpp. Each run writes{" "}
              <code>eval-results/&lt;model&gt;.boundary.jsonl</code> on the phone, one row per turn two.
              <p className="mt-2 text-sm text-ink-soft">The commands to build and run it on your own phone over adb are being confirmed and will appear here.</p>
            </li>
            <li>
              Summarise the rows with <A href={`${reuseSource.repo}/blob/${reuseSource.sha}/tools/snapdragon/results/2026-11-16-reuse-boundary/boundary.py`}>boundary.py</A>, from
              the results folder. On the committed Galaxy S25 Ultra rows:
              <CopyBlock label="summary command" text={`python boundary.py ${LLAMA_ROWS}`} />
              <p className="mt-2 text-sm text-ink-soft">Point it at your own rows file instead to summarise your run.</p>
            </li>
            <li>
              Or on a Firebase Test Lab phone with <A href={reuseSource.ftl}>ftl.sh</A>. This needs your own Firebase project, with the test APK and the models
              in a bucket.
            </li>
          </ol>
        </Section>
    </main>
  );
}
