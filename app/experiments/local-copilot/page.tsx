import { Interval, PairBars, Scorecard, Stack } from "@/components/research/Compare";
import Post, { Figure, Findings, More, Note, postMetadata, Row, Rows, Section, Table } from "@/components/research/Post";
import {
  copilotCells,
  copilotContrasts,
  copilotFiles,
  copilotHarness,
  copilotLinks,
  copilotPinnedModel,
  copilotPlans,
  copilotPrimaryMiss,
  copilotRates,
  copilotReasoning,
  copilotRerun,
  copilotSameFile,
  copilotTasks,
  copilotWait,
} from "@/lib/hardware-studies";

const href = "/experiments/local-copilot/";

export const metadata = postMetadata(href);

const of = copilotTasks.analysed;
const cell = (name: string) => copilotCells.find((c) => c.name === name)!;
const local = cell("Qwen3.6 on the RTX 4090");
const hosted = cell("Copilot Pro+, Auto");
const gemma = cell("Gemma 4 on the RTX 4090");
const oss = cell("gpt-oss-20b on the RTX 4090");
const free = cell("Copilot Free (education), Auto");
const primary = copilotContrasts[0];
const gemmaGap = copilotContrasts.find((c) => c.label === gemma.name)!;
// The registered local setups other than Gemma 4 on the 4090, for "came closest".
const others = copilotCells.filter((c) => !c.name.startsWith("Copilot") && c !== gemma).map((c) => c.passed);
const harness = (model: string) => copilotHarness.find((h) => h.model.startsWith(model))!;
const qwen36 = harness("Qwen3.6");
const qwen38 = harness("Qwen3.8");
const reasoning = (model: string) => copilotReasoning.find((r) => r.model === model)!;
const secs = (s: number) => `${Math.round(s)} s`;
const signed = (v: number) => (v > 0 ? `+${v}` : v < 0 ? `−${-v}` : "0");
const and = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
const prices = and(copilotPlans.map((p) => `$${p.monthly}`));
const usd = (x: number) => `$${x.toFixed(2)}`;

export default function LocalCopilot() {
  return (
    <Post
      href={href}
      sources={[
        { label: "The talk at GitHub Universe", href: "/conferences/github-universe/" },
        { label: "Every result", href: copilotLinks.results },
        { label: "The protocol", href: copilotLinks.protocol },
        { label: "Code, traces and patches", href: copilotLinks.repo },
      ]}
      sourcesNote="The measurement behind GitHub Universe 2026 session BLD1241D, “When is local Copilot worth it? Three open-weight coders vs. Copilot out of the box”. Every run's trace, patch, check result and timing row is committed."
    >
      <Section id="setup" title="What we compared">
        <Rows>
          <Row label="Copilot CLI">
            GitHub&apos;s coding agent for the terminal. It works by calling tools: reading files, running commands, editing code and checking on helper agents it starts.
          </Row>
          <Row label="Hosted Copilot">
            Copilot on GitHub&apos;s own models, in four setups: the Free (education), Pro and Pro+ plans ({prices} a month) on Auto, where GitHub picks the model, and Pro+
            pinned to its top model, {copilotPinnedModel}. Hosted runs spend credits.
          </Row>
          <Row label="Served locally">
            Three downloadable models, Qwen3.6, Gemma 4 and gpt-oss-20b, stored as GGUF files (llama.cpp&apos;s compressed format) and served by llama.cpp. One machine was
            an RTX 4090 rented in the cloud and reached over the network; the other, a 24 GB MacBook Air M5, ran agent and model together.
          </Row>
          <Row label="Finished">
            A task counts as finished when its own test, the repository&apos;s existing tests and a tamper check pass on what the agent left. Each run is stopped at 600 s,
            a 10-minute waiting budget, and time spent on the network counts against that.
          </Row>
          <Row label="Registered or exploratory">
            The ten setups, the tasks, the time limit and the main comparison were committed before scoring. Setups and tests added afterwards are exploratory: shown, but
            outside every comparison the study tests.
          </Row>
          <Row label="Main comparison">
            Qwen3.6 on the 4090 against Copilot Pro+ on Auto. Gaps are in percentage points of the {of} tasks, with a 95% interval: the range the gap could plausibly take on
            other tasks like these.
          </Row>
          <Row label="Declared">
            A gap is declared when two things hold: its whole 95% interval lies more than 10 points from zero, the study&apos;s margin, and its p, the chance of a gap at least
            this large if the two setups were equal, is under 0.05. With nine more comparisons, some gaps would look real by chance, so their p values are corrected first
            (the Holm correction).
          </Row>
        </Rows>
      </Section>

      <Section id="findings" title="What we found">
        <Findings
          items={[
            {
              headline: `On these ${of} tasks, hosted Copilot finished more`,
              line: `In the main comparison, Qwen3.6 on the rented 4090 finished ${local.passed} of ${of} tasks and Copilot Pro+ on Auto ${hosted.passed}: ${-primary.gap} percentage points fewer, with a 95% interval of ${-primary.high} to ${-primary.low} points (p = 0.0005).`,
            },
            {
              headline: "Qwen3.6 lost mostly to a loop, not to the network",
              line: `${copilotPrimaryMiss.loops} of its ${of} runs kept calling one tool over and over, ${copilotPrimaryMiss.agentLoops} of them asking after missing helper agents. ${copilotPrimaryMiss.cappedLoops} of the ${copilotPrimaryMiss.atCap} runs stopped at the 600 s limit were loops.`,
            },
            {
              headline: "Gemma 4 on the 4090 came closest of the registered local setups",
              line: `It finished ${gemma.passed} of ${of} against Pro+ on Auto's ${hosted.passed}. That ${-gemmaGap.gap}-point gap is too uncertain to declare once the study corrects for making nine comparisons (corrected p = 0.108). The other registered local setups finished ${Math.min(...others)} to ${Math.max(...others)}.`,
            },
            {
              headline: "Fast is not the same as finished",
              line: `gpt-oss-20b on the 4090 had the shortest median run of all ten setups, ${oss.wall} s against ${hosted.wall} s for Pro+ on Auto, yet finished only ${oss.passed} of ${of} tasks.`,
            },
            {
              headline: `Another agent finished ${qwen36.pi.passed - qwen36.cli.passed} more tasks with Qwen3.6`,
              line: `In an exploratory test with agent and model on one 4090, Qwen3.6 finished ${qwen36.cli.passed} of ${of} with Copilot CLI and ${qwen36.pi.passed} with pi, another coding agent; Qwen3.8-27B, a model added later, ${qwen38.cli.passed} and ${qwen38.pi.passed}. A second Copilot CLI run moved Qwen3.6 by ${copilotRerun.first - copilotRerun.second}.`,
            },
            {
              headline: "Local was not always cheaper per finished task",
              line: `Counting rented GPU time and hosted credits, but no idle time or monthly fees: Qwen3.6 on the 4090 cost ${local.cost} per finished task, Pro+ on Auto ${hosted.cost}, gpt-oss-20b ${oss.cost}, and the free education plan, which finished all ${free.passed}, ${free.cost}.`,
            },
          ]}
        />
      </Section>

      <Section id="results" title="The results">
        <Figure
          id="scorecard"
          title="Tasks finished, run time and cost for each registered setup"
          lede={`The ten registered setups, on the ${of} tasks every setup ran.`}
          note={`A median of 600 s means at least half the runs hit the limit. Cost: agent time at ${usd(copilotRates.gpuHourUsd)} an hour on the rented 4090, idle and loading excluded; hosted credits at ${usd(copilotRates.creditUsd)}. Owning a 4090 (its purchase and power) and electricity on the MacBook Air are not priced.`}
        >
          <Scorecard
            a="Hosted Copilot"
            b="Served locally"
            rows={copilotCells.map((c) => ({
              name: c.name,
              first: c.name.startsWith("Copilot"),
              passed: c.passed,
              of,
              wall: c.wall,
              cost: c.cost.startsWith("$") ? parseFloat(c.cost.slice(1)) : null,
              costShown: c.cost.startsWith("$") ? c.cost : "not priced",
            }))}
          />
        </Figure>

        <Figure
          id="gaps"
          title="Every registered local setup finished fewer tasks than Copilot Pro+ on Auto"
          lede="Gap in tasks finished against Pro+ on Auto, in percentage points, with its 95% interval; left of zero finished less. The shaded band is the study's 10-point margin. Equivalence inside it is not tested."
          note={`The drawn intervals are not corrected; the p values are. That is why Gemma 4 on the RTX 4090 lies past the margin yet is not declared. Not drawn, because it is not against Pro+ on Auto: the ninth comparison, the same gpt-oss-20b file on the 4090 against the MacBook Air, ${signed(copilotSameFile.gap)} points (${signed(copilotSameFile.low)} to ${signed(copilotSameFile.high)}), ${copilotSameFile.verdict}.`}
        >
          <Interval a="Hosted Copilot" b="Served locally" from={-80} to={40} band={10} rows={copilotContrasts} />
        </Figure>

        <Figure
          id="wait"
          title="The rented 4090 spent a third or more of its time on the network"
          lede="Share of each setup's summed agent time. Prefill is the model reading the prompt, decode is it writing the reply, and the proxy passes requests between the agent and the 4090's model server. On the Air nearly all the time went to prefill and decode."
        >
          <Stack parts={["Prefill", "Decode", "Network and proxy", "Tools and CLI"]} unsplit="Model, hosted and not split" rows={copilotWait} />
        </Figure>

        <Figure
          id="harness"
          title="The same local models under Copilot CLI and under pi"
          lede="Checked after the study: the same model files, server, tasks and checks, run once with Copilot CLI and once with pi. pi has its own instructions and four tools, none for helper agents, so several things change at once and this test cannot say which one mattered. Here agent and model shared one 4090 with no network between them, in new runs. Tasks finished of 24, with the median run."
          note={`Mellum 2.1 was added after the study and ran with reasoning on. In the names, 35B-A3B means 35 billion numbers, about 3 billion used for each word. These Copilot CLI counts are not the scorecard's: gpt-oss-20b ${harness("gpt-oss").cli.passed} here against ${oss.passed} there, Qwen3.6 ${qwen36.cli.passed} against ${local.passed}, Gemma 4 ${harness("Gemma").cli.passed} against ${gemma.passed}. A second Copilot CLI run of Qwen3.6 finished ${copilotRerun.second} instead of ${copilotRerun.first}, so a change of ${copilotRerun.first - copilotRerun.second} is within one rerun.`}
        >
          <PairBars
            a="Copilot CLI"
            b="pi"
            shortA="Copilot CLI"
            shortB="pi"
            shared
            rows={copilotHarness.map((h) => ({
              label: h.model,
              a: { value: h.cli.passed, shown: `${h.cli.passed} of ${of}, ${secs(h.cli.wall)}` },
              b: { value: h.pi.passed, shown: `${h.pi.passed} of ${of}, ${secs(h.pi.wall)}` },
            }))}
          />
        </Figure>

        <More id="numbers" title="Every number" summary="The ten setups and the two-agent check as tables">
          <Table
            label="The ten registered configurations"
            head={["Configuration", "Tasks of 24", "Median run, s", "Cost per task"]}
            min="0"
            right={[1, 2, 3]}
            rows={copilotCells.map((c) => [c.name, c.passed, c.wall.toFixed(1), c.cost.startsWith("$") ? c.cost : "Not priced"])}
          />
          <Table
            label="Same models, two agents"
            head={["Model", "Copilot CLI", "pi"]}
            min="0"
            right={[1, 2]}
            rows={copilotHarness.map((h) => [
              h.model,
              ...[h.cli, h.pi].map((r, i) => (
                <span key={i}>
                  <span className="whitespace-nowrap">
                    {r.passed} of {of},
                  </span>{" "}
                  <span className="whitespace-nowrap">{r.wall.toFixed(1)} s</span>
                </span>
              )),
            ])}
          />
        </More>
      </Section>

      <Section id="method" title="How we ran it">
        <Rows>
          <Row label="Tasks">
            {of} real pending maintenance tasks on three public repositories, each frozen at a commit, with an acceptance check anyone can run. The study
            planned {copilotTasks.planned}, {copilotTasks.planned / copilotTasks.repos} per repository, with a floor of {of}.
          </Row>
          <Row label="Agent">Copilot CLI, the same binary and flags on every setup. Every run starts from a fresh clone.</Row>
          <Row label="Scoring">The checks run outside the agent&apos;s copy.</Row>
          <Row label="Hosted">Paid plans had a credit limit per run.</Row>
          <Row label="Local">llama-server from llama.cpp at commit c1d0e7a. The RTX 4090 was reached through a proxy.</Row>
          <Row label="Models">
            Qwen3.6-35B-A3B and Gemma 4 26B-A4B with reasoning off, gpt-oss-20b at low reasoning effort. GGUF files on the 4090: Qwen3.6 {copilotFiles.qwen36.rtx}, Gemma 4{" "}
            {copilotFiles.gemma4.rtx}. On the Air, smaller ones: {copilotFiles.qwen36.air} and {copilotFiles.gemma4.air}. gpt-oss-20b is the same file on both,{" "}
            {copilotFiles.oss20b}.
          </Row>
          <Row label="Runs">
            754 scored runs: 240 in the ten registered configurations and 514 in exploratory ones. Changes after registration are logged in
            the protocol and marked where they came after related results, such as limiting the analysis to the {of} tasks every setup ran.
          </Row>
          <Row label="Statistics">
            For the main comparison, a task-paired bootstrap interval and a permutation test; for the nine others, the Holm correction.
          </Row>
        </Rows>
      </Section>

      <Section id="limits" title="Limits">
        <Rows>
          <Row label="No buying rule">
            {of} tasks from three repositories chosen by the author support no claim of equivalence, plan ranking or general buying rule.
          </Row>
          <Row label="Whole configurations">
            Model file and quantization (how many bits store each of the model&apos;s numbers), runtime, memory pressure, client OS, tools, credit budget and Auto routing all
            differ. The results compare configurations and do not attribute a gap to hardware alone.
          </Row>
          <Row label="One run each">
            The registered analysis is one run per task and configuration, at temperature 0 with no fixed seed, so its interval is across tasks and does not establish
            repeatability.
          </Row>
          <Row label="A rented 4090">
            For Qwen3.6, the network and proxy took a median of 284.6 s a run. The study estimates a desk 4090 at 176.4 s a run, assuming the agent acts the same. The one capped
            run that was not a loop would have had time left, which is not evidence it would have finished.
          </Row>
          <Row label="Reasoning off">
            With reasoning off, the model does not write out its thinking before it answers, while the hosted models ran as GitHub serves them. Which way that cuts is not settled: with agent and model on one 4090, Mellum passed {reasoning("Mellum 2.1").off} of {of} with reasoning off
            and {reasoning("Mellum 2.1").on} with it on, but Qwen3.6 {reasoning("Qwen3.6").off} and {reasoning("Qwen3.6").on}.
          </Row>
          <Row label="The MacBook Air">
            It paged memory to disk in most of its runs, with 1.6 to 10.1 GB of swap in use, and 13 of the 24 Qwen3.6 runs and 23 of the 24 Gemma 4 runs ran on battery. What that
            changed is not measured.
          </Row>
          <Row label="One agent">
            Copilot CLI is the only agent in the registered design, so results are model-plus-agent outcomes. One model request at a time; several agents at once are not measured.
          </Row>
          <Row label="Isolation">
            The sandbox lowers, and does not rule out, the chance that an agent reached outside its copy of the task, for example to the web. Hosted runs kept web and GitHub tools,
            though no fetching command was detected in their traces. Hosted Auto routing cannot be reproduced; the model each run used is in its trace.
          </Row>
        </Rows>
        <Note>The results document opens with the full list of caveats. Read it before quoting these numbers.</Note>
      </Section>
    </Post>
  );
}
